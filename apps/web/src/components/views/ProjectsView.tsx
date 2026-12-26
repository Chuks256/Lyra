import React, { useState } from 'react';
import { FolderOpen, Plus, Trash2, MessageCircle, X, FolderPlus } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getProjects, createProject, deleteProject, addConversationToProject, removeConversationFromProject } from '../../lib/api';
import { useAppStore } from '../../store/app-store';
import type { Project } from '../../lib/types';

export const ProjectsView: React.FC = () => {
  const qc = useQueryClient();
  const { conversations, setCurrentConversation, setActiveSection } = useAppStore();

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [addingConvTo, setAddingConvTo] = useState<string | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ['projects'], queryFn: getProjects });
  const projects = data?.projects ?? [];

  const createMut = useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      setShowCreate(false); setNewName(''); setNewDesc('');
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteProject,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  });

  const addConvMut = useMutation({
    mutationFn: ({ projectId, conversationId }: { projectId: string; conversationId: string }) =>
      addConversationToProject(projectId, conversationId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); setAddingConvTo(null); },
  });

  const removeConvMut = useMutation({
    mutationFn: ({ projectId, convId }: { projectId: string; convId: string }) =>
      removeConversationFromProject(projectId, convId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  });

  const handleCreate = () => {
    if (!newName.trim()) return;
    createMut.mutate({ name: newName.trim(), description: newDesc.trim() || undefined });
  };

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Projects
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Organise conversations into focused workspaces
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px',
              borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 500,
              background: 'var(--accent)', color: 'white', border: 'none', cursor: 'pointer',
            }}
          >
            <Plus size={14} /> New Project
          </button>
        </div>

        {/* Create form */}
        {showCreate && (
          <div style={{
            padding: '18px 20px', marginBottom: 20,
            background: 'var(--bg-secondary)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)', animation: 'lyra-pop-in 0.22s ease both',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>New Project</span>
              <button onClick={() => setShowCreate(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}>
                <X size={15} />
              </button>
            </div>
            <input
              autoFocus value={newName} onChange={e => setNewName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              placeholder="Project name"
              style={{
                width: '100%', padding: '8px 12px', marginBottom: 8, fontSize: 14,
                borderRadius: 'var(--radius-sm)', background: 'var(--bg-primary)',
                border: '1px solid var(--border)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
              }}
            />
            <input
              value={newDesc} onChange={e => setNewDesc(e.target.value)}
              placeholder="Description (optional)"
              style={{
                width: '100%', padding: '8px 12px', marginBottom: 14, fontSize: 13,
                borderRadius: 'var(--radius-sm)', background: 'var(--bg-primary)',
                border: '1px solid var(--border)', color: 'var(--text-secondary)', outline: 'none', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={handleCreate} disabled={!newName.trim() || createMut.isPending}
                style={{
                  padding: '7px 16px', borderRadius: 'var(--radius-sm)', fontSize: 13, fontWeight: 500,
                  background: 'var(--accent)', color: 'white', border: 'none',
                  cursor: newName.trim() ? 'pointer' : 'default', opacity: !newName.trim() ? 0.5 : 1,
                }}
              >
                {createMut.isPending ? 'Creating…' : 'Create'}
              </button>
              <button onClick={() => setShowCreate(false)} style={{ padding: '7px 14px', borderRadius: 'var(--radius-sm)', fontSize: 13, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {isLoading && <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><span className="lyra-spinner" /></div>}

        {!isLoading && projects.length === 0 && (
          <div style={{ padding: '56px 24px', textAlign: 'center', border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <FolderOpen size={36} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>No projects yet</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-tertiary)' }}>Create a project to group related conversations.</p>
          </div>
        )}

        <div className="lyra-card-grid">
          {projects.map((p: Project, i: number) => {
            const expanded = expandedId === p.id;
            const projConvs = conversations.filter(c => p.conversationIds.includes(c.id));
            const unassigned = conversations.filter(c => !p.conversationIds.includes(c.id));

            return (
              <div key={p.id} style={{
                background: 'var(--bg-secondary)', border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-lg)', overflow: 'hidden',
                animation: `lyra-fade-up 0.25s ease ${i * 0.05}s both`,
              }}>
                <div
                  onClick={() => setExpandedId(expanded ? null : p.id)}
                  style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}
                >
                  <div style={{
                    width: 36, height: 36, borderRadius: 'var(--radius-sm)', flexShrink: 0,
                    background: 'rgba(10,132,255,0.12)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <FolderOpen size={18} style={{ color: 'var(--accent)' }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      {p.name}
                      <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 400 }}>
                        {p.conversationIds.length} convo{p.conversationIds.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    {p.description && (
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.description}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); deleteMut.mutate(p.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 4, borderRadius: 'var(--radius-sm)', flexShrink: 0 }}
                    title="Delete project"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {expanded && (
                  <div style={{ borderTop: '1px solid var(--border-light)', padding: '10px 16px 14px' }}>
                    {projConvs.length === 0 ? (
                      <p style={{ margin: '4px 0 10px', fontSize: 12, color: 'var(--text-tertiary)' }}>No conversations yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 }}>
                        {projConvs.map(conv => (
                          <div key={conv.id} style={{
                            display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                            borderRadius: 'var(--radius-sm)', background: 'var(--bg-primary)', border: '1px solid var(--border-light)',
                          }}>
                            <MessageCircle size={12} style={{ flexShrink: 0, color: 'var(--text-tertiary)' }} />
                            <span
                              onClick={() => { setCurrentConversation(conv.id); setActiveSection('chat'); }}
                              style={{ flex: 1, fontSize: 12, color: 'var(--text-primary)', cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                            >
                              {conv.title ?? 'Untitled'}
                            </span>
                            <button
                              onClick={() => removeConvMut.mutate({ projectId: p.id, convId: conv.id })}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 2 }}
                            >
                              <X size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {addingConvTo === p.id ? (
                      <div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 160, overflowY: 'auto', marginBottom: 8 }}>
                          {unassigned.length === 0
                            ? <p style={{ margin: 0, fontSize: 12, color: 'var(--text-tertiary)' }}>All conversations are already added.</p>
                            : unassigned.map(conv => (
                              <button
                                key={conv.id}
                                onClick={() => addConvMut.mutate({ projectId: p.id, conversationId: conv.id })}
                                style={{
                                  display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left',
                                  padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                                  background: 'var(--bg-primary)', border: '1px solid var(--border-light)',
                                  cursor: 'pointer', fontSize: 12, color: 'var(--text-secondary)',
                                }}
                              >
                                <MessageCircle size={12} style={{ flexShrink: 0 }} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {conv.title ?? 'Untitled'}
                                </span>
                              </button>
                            ))
                          }
                        </div>
                        <button onClick={() => setAddingConvTo(null)} style={{ fontSize: 12, color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer' }}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setAddingConvTo(p.id)}
                        style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                      >
                        <FolderPlus size={13} /> Add conversation
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
