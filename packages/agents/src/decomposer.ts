import type { ModelInfo, TaskPlan, SubTask } from '@lyra/shared';

const COMPLEX_KEYWORDS = ['build', 'create', 'research', 'analyze', 'review', 'implement'];
const SEQUENCE_KEYWORDS = ['and', 'also', 'then', 'after', 'next', 'finally', 'additionally'];

function generateId(): string {
  return `subtask-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function countComplexKeywords(prompt: string): number {
  const lower = prompt.toLowerCase();
  return COMPLEX_KEYWORDS.filter((kw) => lower.includes(kw)).length;
}

function countSequenceKeywords(prompt: string): number {
  const lower = prompt.toLowerCase();
  return SEQUENCE_KEYWORDS.filter((kw) => {
    const regex = new RegExp(`\\b${kw}\\b`);
    return regex.test(lower);
  }).length;
}

function extractTasks(prompt: string): Array<{ description: string; role: string }> {
  const lower = prompt.toLowerCase();
  const tasks: Array<{ description: string; role: string }> = [];

  // Split on sequence keywords to identify individual tasks
  const sentenceParts = prompt.split(/\b(?:and|also|then|after|next|finally|additionally)\b/i);

  for (const part of sentenceParts) {
    const trimmed = part.trim();
    if (!trimmed || trimmed.length < 5) continue;

    // Determine agent role from keywords
    let role = 'general';
    const lowerPart = trimmed.toLowerCase();

    if (lowerPart.match(/\b(build|implement|create|write|code|develop)\b/)) {
      role = 'developer';
    } else if (lowerPart.match(/\b(research|search|find|look up|investigate)\b/)) {
      role = 'researcher';
    } else if (lowerPart.match(/\b(analyze|analyse|review|evaluate|assess)\b/)) {
      role = 'analyst';
    } else if (lowerPart.match(/\b(test|verify|validate|check)\b/)) {
      role = 'tester';
    } else if (lowerPart.match(/\b(document|summarize|describe|explain)\b/)) {
      role = 'writer';
    }

    tasks.push({ description: trimmed, role });
  }

  return tasks.slice(0, 4); // Max 4 subtasks
}

export class TaskDecomposer {
  async analyze(prompt: string, _availableModels: ModelInfo[]): Promise<TaskPlan | null> {
    const wordCount = prompt.split(/\s+/).length;
    const complexCount = countComplexKeywords(prompt);
    const sequenceCount = countSequenceKeywords(prompt);

    // Simple heuristics: return null for simple requests
    // Simple: short, single question, low complexity
    if (wordCount < 15 && complexCount === 0) {
      return null; // Direct answer
    }

    if (wordCount < 20 && sequenceCount === 0 && complexCount <= 1) {
      return null; // Single-task
    }

    // Complex: multiple tasks, long prompts, or multiple complex keywords
    const isComplex =
      (complexCount >= 2 && sequenceCount >= 1) ||
      (wordCount > 50 && complexCount >= 1) ||
      sequenceCount >= 2;

    if (!isComplex) {
      return null;
    }

    const extractedTasks = extractTasks(prompt);
    if (extractedTasks.length < 2) {
      return null; // Not enough distinct tasks to decompose
    }

    const subtasks: SubTask[] = extractedTasks.map((t, i) => ({
      id: generateId(),
      description: t.description,
      agentRole: t.role,
      dependsOn: i > 0 ? [] : [], // Could add dependencies but keep it simple for now
      status: 'pending',
    }));

    const reasoning = [
      `Prompt contains ${complexCount} complex action keywords and ${sequenceCount} sequence connectors.`,
      `Identified ${subtasks.length} distinct subtasks across roles: ${subtasks.map((s) => s.agentRole).join(', ')}.`,
      `Word count: ${wordCount} words suggests a multi-step task.`,
    ].join(' ');

    return { subtasks, reasoning };
  }
}
