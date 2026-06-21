import React from 'react';

function initialLetter(name) {
  return name ? name.trim().charAt(0).toUpperCase() : '?';
}

export default function StoryBar({ stories, currentUser, onOpenUpload, onOpenViewer }) {
  // Find current user's group, if any
  const currentUserGroup = stories.find(g => g.userId === currentUser.id);
  const otherStories = stories.filter(g => g.userId !== currentUser.id);

  const getFirstName = (name) => {
    if (!name) return '';
    return name.split(' ')[0];
  };

  return (
    <div style={{
      display: 'flex',
      overflowX: 'auto',
      scrollbarWidth: 'none',
      padding: '16px',
      gap: '16px',
      marginBottom: '8px',
      msOverflowStyle: 'none' // IE and Edge
    }} className="story-bar-container">
      <style>{`
        .story-bar-container::-webkit-scrollbar {
          display: none;
        }
      `}</style>
      
      {/* YOUR STORY */}
      <div 
        onClick={onOpenUpload}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          border: '2px dashed rgba(255,255,255,0.30)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          background: currentUser.avatar ? `url(${currentUser.avatar}) center/cover` : '#1E1E1E',
          color: '#FFFFFF',
          fontSize: '24px',
          fontWeight: '600',
          transition: 'transform 200ms ease',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
        >
          {!currentUser.avatar && initialLetter(currentUser.name)}
          
          {/* Plus Badge */}
          <div style={{
            position: 'absolute',
            bottom: '0',
            right: '0',
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            background: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid #000000',
            color: '#0A0A0A',
            fontSize: '14px',
            fontWeight: 'bold',
            lineHeight: 1
          }}>
            +
          </div>
        </div>
        <span style={{ color: '#888888', fontSize: '11px', marginTop: '6px' }}>Your Story</span>
      </div>

      {/* OTHER STORIES */}
      {currentUserGroup && currentUserGroup.stories && currentUserGroup.stories.length > 0 && (
         <div 
         onClick={() => onOpenViewer(0)} // index 0 is always current user in our API logic if they have stories
         style={{
           display: 'flex',
           flexDirection: 'column',
           alignItems: 'center',
           cursor: 'pointer',
           flexShrink: 0,
         }}
       >
         <div style={{
           width: '64px',
           height: '64px',
           borderRadius: '50%',
           border: `2px solid ${currentUserGroup.hasUnviewed ? '#FFFFFF' : '#333333'}`,
           display: 'flex',
           alignItems: 'center',
           justifyContent: 'center',
           background: currentUserGroup.userAvatar ? `url(${currentUserGroup.userAvatar}) center/cover` : '#1E1E1E',
           color: '#FFFFFF',
           fontSize: '24px',
           fontWeight: '600',
           padding: '2px', // space for ring
           backgroundClip: 'content-box',
           transition: 'transform 200ms ease',
         }}
         onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; }}
         onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
         >
           {!currentUserGroup.userAvatar && initialLetter(currentUserGroup.userName)}
         </div>
         <span style={{ color: '#888888', fontSize: '11px', marginTop: '6px' }}>View yours</span>
       </div>
      )}

      {otherStories.map((group, index) => {
        // Offset index by 1 if currentUserGroup exists and is in the list
        const actualIndex = stories.findIndex(g => g.userId === group.userId);
        
        return (
          <div 
            key={group.userId}
            onClick={() => onOpenViewer(actualIndex)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              border: `2px solid ${group.hasUnviewed ? '#FFFFFF' : '#333333'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: group.userAvatar ? `url(${group.userAvatar}) center/cover` : '#1E1E1E',
              color: '#FFFFFF',
              fontSize: '24px',
              fontWeight: '600',
              padding: '2px',
              backgroundClip: 'content-box',
              transition: 'transform 200ms ease',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
            >
              {!group.userAvatar && initialLetter(group.userName)}
            </div>
            <span style={{ color: '#888888', fontSize: '11px', marginTop: '6px' }}>
              {getFirstName(group.userName)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
