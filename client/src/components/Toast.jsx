import { useEffect, useState } from 'react';

const Toast = ({ message, type = 'info', duration = 4000, onClose }) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Auto-dismiss after duration
    const timer = setTimeout(() => {
      setIsVisible(false);
      // Allow exit animation to complete before calling onClose
      setTimeout(onClose, 300);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const getToastStyles = () => {
    const baseStyles = {
      position: 'fixed',
      top: '20px',
      right: '20px',
      padding: '12px 16px',
      borderRadius: '8px',
      boxShadow: 'var(--shadow-card)',
      border: '1px solid var(--color-glass-border)',
      backdropFilter: 'blur(12px)',
      backgroundColor: 'var(--color-bg-card)',
      color: 'var(--color-text-primary)',
      fontSize: '14px',
      fontWeight: '500',
      maxWidth: '300px',
      wordWrap: 'break-word',
      zIndex: '9999',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    };

    const typeStyles = {
      success: {
        borderLeft: '4px solid var(--color-success)',
        backgroundColor: 'rgba(16, 185, 129, 0.1)'
      },
      error: {
        borderLeft: '4px solid var(--color-danger)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)'
      },
      warning: {
        borderLeft: '4px solid var(--color-warning)',
        backgroundColor: 'rgba(245, 158, 11, 0.1)'
      },
      info: {
        borderLeft: '4px solid var(--color-info)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)'
      }
    };

    return { ...baseStyles, ...typeStyles[type] };
  };

  return (
    <div className={isVisible ? 'toast-enter' : 'toast-exit'} style={getToastStyles()} role="alert" aria-live="polite">
      <span aria-hidden="true">
        {type === 'success' && 'Success'}
        {type === 'error' && 'Error'}
        {type === 'warning' && 'Warning'}
        {type === 'info' && 'Info'}
      </span>
      <span>{message}</span>
    </div>
  );
};

export default Toast;
