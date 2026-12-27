import React from 'react';
import { ConversationView } from '../conversation/ConversationView';
import { ModelsView } from '../views/ModelsView';
import { SettingsView } from '../views/SettingsView';
import { AgentsView } from '../views/AgentsView';
import { TasksView } from '../views/TasksView';
import { ProjectsView } from '../views/ProjectsView';
import { WorkspaceView } from '../views/WorkspaceView';
import { UsageView } from '../views/UsageView';
import { McpServersView } from '../views/McpServersView';
import { useAppStore } from '../../store/app-store';

export const MainArea: React.FC = () => {
  const activeSection = useAppStore((s) => s.activeSection);

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column',
      overflow: 'hidden', minWidth: 0, background: 'var(--bg-primary)',
    }}>
      {activeSection === 'chat'      && <ConversationView />}
      {activeSection === 'models'    && <ModelsView />}
      {activeSection === 'settings'  && <SettingsView />}
      {activeSection === 'agents'    && <AgentsView />}
      {activeSection === 'tasks'     && <TasksView />}
      {activeSection === 'projects'  && <ProjectsView />}
      {activeSection === 'workspace' && <WorkspaceView />}
      {activeSection === 'usage'     && <UsageView />}
      {activeSection === 'mcp'       && <McpServersView />}
    </div>
  );
};
