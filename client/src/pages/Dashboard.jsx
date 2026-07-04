import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import { ConversationListSkeleton } from '../components/SkeletonLoader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { getUsers, searchUsers } from '../api/users.js';
import { getGroups, createGroup } from '../api/groups.js';
import { getStories } from '../api/stories.js';
import StoryBar from '../components/StoryBar.jsx';
import StoryUpload from '../components/StoryUpload.jsx';
import StoryViewer from '../components/StoryViewer.jsx';
import dashboardBg from '../assets/dashboard-bg.jpg';

function initialLetter(name) {
  return name.trim().charAt(0).toUpperCase() || '?';
}

export default function Dashboard() {
  const { accessToken } = useAuth();
  const { socket, onlineUsers } = useSocket();
  const [query, setQuery] = useState('');
  const [contacts, setContacts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('direct'); // 'direct' or 'groups'

  // Create Group Modal State
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [modalQuery, setModalQuery] = useState('');
  const [allUsers, setAllUsers] = useState([]);

  // Stories State
  const [stories, setStories] = useState([]);
  const [showUpload, setShowUpload] = useState(false);
  const [showViewer, setShowViewer] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);

  const fetchStories = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await getStories(accessToken);
      setStories(res.data || []);
    } catch (err) {
      console.error('Failed to load stories:', err);
    }
  }, [accessToken]);

  useEffect(() => {
    if (showCreateGroup && accessToken) {
      getUsers(accessToken).then(res => {
        setAllUsers(Array.isArray(res.data?.data) ? res.data.data : []);
      }).catch(console.error);
    } else {
      setSelectedMembers([]);
      setModalQuery('');
      setNewGroupName('');
      setNewGroupDesc('');
    }
  }, [showCreateGroup, accessToken]);

  // Fetch all users and groups on mount
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const [usersRes, groupsRes] = await Promise.all([
          getUsers(accessToken),
          getGroups(accessToken)
        ]);
        if (!cancelled) {
          setContacts(Array.isArray(usersRes.data?.data) ? usersRes.data.data : []);
          const groupData = Array.isArray(groupsRes.data?.data) ? groupsRes.data.data : [];
          setGroups(groupData);
          if (socket) {
            socket.emit('joinGroupRooms', groupData.map(g => g._id));
          }
        }
      } catch (err) {
        console.error('Failed to load data:', err);
        const errMsg = err.response?.data?.message || err.message || 'Failed to load data';
        if (!cancelled) setError(`Failed to load: ${errMsg}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    fetchStories();
    return () => { cancelled = true; };
  }, [accessToken, socket, fetchStories]);

  // Search users when query changes (debounced) - only affects contacts for now
  useEffect(() => {
    if (!accessToken || activeTab !== 'direct') return;
    const q = query.trim();
    if (!q) {
      let cancelled = false;
      getUsers(accessToken)
        .then((res) => {
          if (!cancelled) setContacts(Array.isArray(res.data?.data) ? res.data.data : []);
        })
        .catch(() => {});
      return () => { cancelled = true; };
    }

    const timer = setTimeout(async () => {
      try {
        const res = await searchUsers(accessToken, q);
        setContacts(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch {
        /* keep current list on error */
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, accessToken, activeTab]);

  // Update last preview on incoming socket messages
  useEffect(() => {
    if (!socket) return;

    const onReceiveMessage = (message) => {
      if (message.groupId) {
        setGroups((prev) =>
          prev.map((g) =>
            String(g._id) === String(message.groupId)
              ? {
                  ...g,
                  lastMessage: 'New message',
                  unread: Number(g.unread || 0) + 1,
                }
              : g
          )
        );
      } else {
        const senderId = String(message?.senderId ?? '');
        if (!senderId) return;

        setContacts((prev) =>
          prev.map((contact) =>
            String(contact.id) === senderId
              ? {
                  ...contact,
                  lastMessage: 'New encrypted message',
                  time: 'Just now',
                  unread: Number(contact.unread || 0) + 1,
                }
              : contact
          )
        );
      }
    };

    socket.on('receiveMessage', onReceiveMessage);
    return () => {
      socket.off('receiveMessage', onReceiveMessage);
    };
  }, [socket]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    if (selectedMembers.length === 0) {
      alert('At least 1 member must be added to create a group');
      return;
    }
    
    setIsCreating(true);
    try {
      const res = await createGroup(accessToken, { 
        name: newGroupName, 
        description: newGroupDesc,
        memberIds: selectedMembers.map(m => m.id)
      });
      const newGroup = res.data.data;
      setGroups(prev => [newGroup, ...prev]);
      if (socket) {
        socket.emit('joinGroupRooms', [newGroup._id]);
      }
      setShowCreateGroup(false);
    } catch (err) {
      alert('Failed to create group');
    } finally {
      setIsCreating(false);
    }
  };

  const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  const renderContacts = () => {
    if (contacts.length === 0) {
      return (
        <p className="sc-empty-chat" style={{ textAlign: 'center', color: '#888888', marginTop: '2rem' }}>
          {query.trim() ? 'No contacts match your search.' : 'No other users yet. Invite someone to sign up!'}
        </p>
      );
    }
    return contacts.map((c) => (
      <Link key={c.id} to={`/chat/${c.id}`} className="lazo-contact-item contact-hover">
        <div className="lazo-avatar-wrap">
          {c.avatar ? (
            <img src={c.avatar.startsWith('http') ? c.avatar : `${backendUrl}${c.avatar}`} alt="" className="lazo-avatar lazo-avatar-photo" style={{ width: '40px', height: '40px', maxWidth: '40px', maxHeight: '40px', borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div className="lazo-avatar">{initialLetter(c.name)}</div>
          )}
          {onlineUsers.includes(String(c.id)) && <div className="lazo-online-dot online-dot"></div>}
        </div>
        <div className="lazo-contact-middle">
          <div className="lazo-contact-name">{c.name}</div>
          <div className="lazo-contact-sub">{c.lastMessage || c.email}</div>
        </div>
        <div className="lazo-contact-right">
          {c.time || ''}
          {c.unread > 0 && <span className="badge-enter" style={{ marginLeft: '8px', background: '#FFFFFF', color: '#0A0A0A', padding: '2px 6px', borderRadius: '10px', fontSize: '11px', fontWeight: 'bold' }}>{c.unread}</span>}
        </div>
        <div className="lazo-contact-divider"></div>
      </Link>
    ));
  };

  const renderGroups = () => {
    if (groups.length === 0) {
      return (
        <div style={{ textAlign: 'center', color: '#888888', marginTop: '2rem' }}>
          <p>No groups yet.</p>
          <button className="lazo-new-group-btn btn-press" onClick={() => setShowCreateGroup(true)} style={{ marginTop: '1rem' }}>
            Create your first group
          </button>
        </div>
      );
    }
    return groups.map((g) => (
      <Link key={g._id} to={`/group/${g._id}`} className="lazo-contact-item contact-hover">
        <div className="lazo-avatar-wrap">
          <div className="lazo-avatar">{g.avatar || '💬'}</div>
        </div>
        <div className="lazo-contact-middle">
          <div className="lazo-contact-name">{g.name}</div>
          <div className="lazo-contact-sub">{g.lastMessage || g.description || 'No messages yet'}</div>
        </div>
        <div className="lazo-contact-right">
          {g.unread > 0 && <span className="badge-enter" style={{ marginLeft: '8px', background: '#FFFFFF', color: '#0A0A0A', padding: '2px 6px', borderRadius: '10px', fontSize: '11px', fontWeight: 'bold' }}>{g.unread}</span>}
        </div>
        <div className="lazo-contact-divider"></div>
      </Link>
    ));
  };

  return (
    <div className="page-enter" style={{ position: 'relative', minHeight: '100vh', backgroundImage: `url(${dashboardBg})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed', backgroundRepeat: 'no-repeat' }}>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(10, 10, 10, 0.85)', zIndex: 0, pointerEvents: 'none' }} />
      <div style={{ position: 'relative', zIndex: 1 }}>
      <Navbar />
      <main className="lazo-dashboard-container">
        <div className="stagger-2">
          <StoryBar 
            stories={stories}
            currentUser={{ id: useAuth().user?.id, name: useAuth().user?.name, avatar: useAuth().user?.avatar }}
            onOpenUpload={() => setShowUpload(true)}
            onOpenViewer={(index) => {
              setActiveStoryIndex(index);
              setShowViewer(true);
            }}
          />
        </div>

        <div className="lazo-search-wrap stagger-3">
          <span className="lazo-search-icon">🔍</span>
          <input
            className="lazo-search-input"
            type="search"
            placeholder={activeTab === 'direct' ? "Search contacts…" : "Search groups…"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter"
          />
        </div>

        <div className="lazo-tabs stagger-4">
          <button 
            className={`lazo-tab btn-press ${activeTab === 'direct' ? 'active' : ''}`}
            onClick={() => setActiveTab('direct')} 
          >
            Direct Messages
          </button>
          <button 
            className={`lazo-tab btn-press ${activeTab === 'groups' ? 'active' : ''}`}
            onClick={() => setActiveTab('groups')} 
          >
            Groups
          </button>
          {activeTab === 'groups' && (
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
              <button className="lazo-new-group-btn btn-press" onClick={() => setShowCreateGroup(true)}>
                + New Group
              </button>
            </div>
          )}
        </div>

        {error ? (
          <p style={{ textAlign: 'center', color: '#ef4444', marginTop: '2rem' }}>{error}</p>
        ) : loading ? (
          <div className="lazo-contact-list">
            <ConversationListSkeleton count={6} />
          </div>
        ) : (
          <div className="lazo-contact-list tab-content-enter stagger-5" key={activeTab}>
            {activeTab === 'direct' ? renderContacts() : renderGroups()}
          </div>
        )}

        {showCreateGroup && (
          <div className="sc-modal-overlay" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
            background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
          }}>
            <div className="sc-modal" style={{ background: 'var(--sc-bg-surface)', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
              <h2 style={{ marginTop: 0 }}>Create Group</h2>
              <form onSubmit={handleCreateGroup}>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Group Name</label>
                  <input type="text" className="sc-input" value={newGroupName} onChange={e => setNewGroupName(e.target.value)} required />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Description</label>
                  <input type="text" className="sc-input" value={newGroupDesc} onChange={e => setNewGroupDesc(e.target.value)} />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Add Members</label>
                  {selectedMembers.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      {selectedMembers.map(m => (
                        <div key={m.id} style={{ background: 'var(--sc-accent)', color: '#fff', padding: '0.2rem 0.5rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.85rem' }}>
                          {m.name}
                          <button type="button" onClick={() => setSelectedMembers(prev => prev.filter(x => x.id !== m.id))} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 0 }}>&times;</button>
                        </div>
                      ))}
                    </div>
                  )}
                  <input type="search" className="sc-input" placeholder="Search users..." value={modalQuery} onChange={e => setModalQuery(e.target.value)} />
                  <div style={{ maxHeight: '150px', overflowY: 'auto', marginTop: '0.5rem', border: '1px solid var(--sc-border)', borderRadius: '6px' }}>
                    {allUsers.filter(u => !selectedMembers.find(sm => sm.id === u.id) && (u.name.toLowerCase().includes(modalQuery.toLowerCase()) || u.email.toLowerCase().includes(modalQuery.toLowerCase()))).map(u => (
                      <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem', borderBottom: '1px solid var(--sc-border)' }}>
                        <div>{u.name} <span style={{fontSize:'0.8rem', color:'gray'}}>{u.email}</span></div>
                        <button type="button" className="sc-btn sc-btn-outline" style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }} onClick={() => setSelectedMembers(prev => [...prev, u])}>+ Add</button>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="sc-btn sc-btn-outline" onClick={() => setShowCreateGroup(false)}>Cancel</button>
                  <button type="submit" className="sc-btn sc-btn-primary" disabled={isCreating || !newGroupName.trim() || selectedMembers.length === 0}>
                    {isCreating ? 'Creating...' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showUpload && (
          <StoryUpload 
            token={accessToken}
            onClose={() => setShowUpload(false)}
            onSuccess={() => {
              setShowUpload(false);
              fetchStories();
            }}
          />
        )}

        {showViewer && (
          <StoryViewer 
            stories={stories}
            initialGroupIndex={activeStoryIndex}
            token={accessToken}
            currentUser={{ id: useAuth().user?.id }}
            onClose={() => setShowViewer(false)}
            onRefresh={fetchStories}
          />
        )}
      </main>
      </div>
    </div>
  );
}
