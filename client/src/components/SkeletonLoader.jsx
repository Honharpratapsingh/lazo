import React from 'react';

const SkeletonLoader = ({ 
  type = 'card', 
  width, 
  height, 
  lines = 3, 
  className = '',
  style = {} 
}) => {
  const baseStyle = {
    background: 'linear-gradient(90deg, rgba(255,255,255,0.05) 25%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0.05) 75%)',
    backgroundSize: '200% 100%',
    animation: 'pulse 1.5s ease-in-out infinite',
    borderRadius: '8px',
    ...style
  };

  const renderCardSkeleton = () => (
    <div 
      className={`skeleton-card ${className}`}
      style={{
        ...baseStyle,
        width: width || '100%',
        height: height || '120px',
        padding: '16px',
        border: '1px solid var(--color-glass-border)',
        borderRadius: 'var(--border-radius-card)',
        backgroundColor: 'var(--color-bg-card)',
        backdropFilter: 'blur(12px)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
        <div 
          className="avatar-shimmer"
          style={{
            ...baseStyle,
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            flexShrink: 0
          }}
        />
        <div style={{ flex: 1 }}>
          <div 
            style={{
              ...baseStyle,
              width: '60%',
              height: '16px',
              marginBottom: '8px'
            }}
          />
          <div 
            style={{
              ...baseStyle,
              width: '40%',
              height: '12px'
            }}
          />
        </div>
      </div>
      <div 
        style={{
          ...baseStyle,
          width: '80%',
          height: '14px',
          marginBottom: '6px'
        }}
      />
      <div 
        style={{
          ...baseStyle,
          width: '70%',
          height: '14px'
        }}
      />
    </div>
  );

  const renderMessageSkeleton = () => (
    <div 
      className={`skeleton-message ${className}`}
      style={{
        ...baseStyle,
        width: width || '100%',
        height: height || 'auto',
        padding: '16px 20px',
        border: '1px solid var(--color-glass-border)',
        borderLeft: '3px solid var(--color-text-secondary)',
        borderRadius: 'var(--border-radius-card)',
        backgroundColor: 'var(--color-bg-card)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        gap: '12px',
        alignItems: 'flex-start'
      }}
    >
      <div 
        style={{
          ...baseStyle,
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          flexShrink: 0
        }}
      />
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <div 
            style={{
              ...baseStyle,
              width: '120px',
              height: '16px'
            }}
          />
          <div 
            style={{
              ...baseStyle,
              width: '60px',
              height: '12px'
            }}
          />
        </div>
        <div 
          style={{
            ...baseStyle,
            width: '100%',
            height: '14px',
            marginBottom: '6px'
          }}
        />
        <div 
          style={{
            ...baseStyle,
            width: '85%',
            height: '14px',
            marginBottom: '6px'
          }}
        />
        <div 
          style={{
            ...baseStyle,
            width: '70%',
            height: '14px'
          }}
        />
      </div>
    </div>
  );

  const renderTextSkeleton = () => (
    <div className={`skeleton-text ${className}`} style={{ width: width || '100%' }}>
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          style={{
            ...baseStyle,
            height: height || '14px',
            marginBottom: index < lines - 1 ? '6px' : '0',
            width: index === lines - 1 ? '70%' : '100%'
          }}
        />
      ))}
    </div>
  );

  const renderAvatarSkeleton = () => (
    <div 
      className={`skeleton-avatar ${className}`}
      style={{
        ...baseStyle,
        width: width || '40px',
        height: height || '40px',
        borderRadius: '50%'
      }}
    />
  );

  const renderButtonSkeleton = () => (
    <div 
      className={`skeleton-button ${className}`}
      style={{
        ...baseStyle,
        width: width || '80px',
        height: height || '36px',
        borderRadius: '6px'
      }}
    />
  );

  const renderInputSkeleton = () => (
    <div 
      className={`skeleton-input ${className}`}
      style={{
        ...baseStyle,
        width: width || '100%',
        height: height || '40px',
        borderRadius: '6px',
        border: '1px solid var(--color-glass-border)'
      }}
    />
  );

  switch (type) {
    case 'card':
      return renderCardSkeleton();
    case 'message':
      return renderMessageSkeleton();
    case 'avatar':
      return renderAvatarSkeleton();
    case 'button':
      return renderButtonSkeleton();
    case 'input':
      return renderInputSkeleton();
    case 'text':
    default:
      return renderTextSkeleton();
  }
};

// Pre-configured skeleton components for common use cases
export const MessageListSkeleton = ({ count = 5 }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
    {Array.from({ length: count }).map((_, index) => (
      <SkeletonLoader key={index} type="message" />
    ))}
  </div>
);

export const ConversationListSkeleton = ({ count = 6 }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
    {Array.from({ length: count }).map((_, index) => (
      <SkeletonLoader key={index} type="card" height="100px" />
    ))}
  </div>
);

export const AIResponseSkeleton = () => (
  <div style={{ 
    padding: '20px', 
    border: '1px solid var(--color-glass-border)', 
    borderRadius: 'var(--border-radius-card)',
    backgroundColor: 'var(--color-bg-card)',
    backdropFilter: 'blur(12px)'
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
      <SkeletonLoader type="avatar" width="32px" height="32px" />
      <SkeletonLoader type="text" lines={1} width="120px" height="16px" />
    </div>
    <SkeletonLoader type="text" lines={3} />
  </div>
);

export default SkeletonLoader;
