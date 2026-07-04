import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSocket } from './SocketContext.jsx';
import { useAuth } from './AuthContext.jsx';
import CallModal from '../components/CallModal.jsx';

const CallContext = createContext(null);

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

/**
 * Call states: 'idle' | 'outgoing' | 'incoming' | 'active'
 */
export function CallProvider({ children }) {
  const { socket } = useSocket();
  const { user } = useAuth();

  const [callState, setCallState] = useState('idle');
  const [callType, setCallType] = useState('voice'); // 'voice' or 'video'
  const [callerId, setCallerId] = useState(null);
  const [callerName, setCallerName] = useState('');
  const [callerAvatar, setCallerAvatar] = useState(null);
  const [remoteUserId, setRemoteUserId] = useState(null);
  const [callDuration, setCallDuration] = useState(0);

  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);

  const peerRef = useRef(null);
  const incomingSignalRef = useRef(null);
  const durationIntervalRef = useRef(null);

  // Cleanup streams
  const cleanupStreams = useCallback(() => {
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      setLocalStream(null);
    }
    setRemoteStream(null);
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
    }
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
  }, [localStream]);

  const resetCall = useCallback(() => {
    cleanupStreams();
    setCallState('idle');
    setCallType('voice');
    setCallerId(null);
    setCallerName('');
    setCallerAvatar(null);
    setRemoteUserId(null);
    setCallDuration(0);
    setIsMuted(false);
    setIsCameraOff(false);
    incomingSignalRef.current = null;
  }, [cleanupStreams]);

  // Create native RTCPeerConnection
  const createPeer = useCallback((initiator, stream, targetUserId) => {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    // Add local tracks to the connection
    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    // Handle ICE candidates — send them to the remote peer via socket
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket?.emit('iceCandidate', {
          to: targetUserId,
          candidate: event.candidate,
        });
      }
    };

    // Handle remote stream
    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      }
    };

    // Handle connection close
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        resetCall();
      }
    };

    peerRef.current = pc;

    if (initiator) {
      // Create and send offer
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          socket?.emit('callUser', {
            userToCall: targetUserId,
            signalData: { type: 'offer', sdp: pc.localDescription },
            from: user?.id,
            callerName: user?.name || 'Unknown',
            callType,
          });
        })
        .catch((err) => {
          console.error('Failed to create offer:', err);
          resetCall();
        });
    }

    return pc;
  }, [socket, user, callType, resetCall]);

  // Start a call
  const startCall = useCallback(async (targetUserId, type = 'voice', targetName = '', targetAvatar = null) => {
    if (callState !== 'idle') return;

    try {
      const constraints = {
        audio: true,
        video: type === 'video',
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setLocalStream(stream);
      setCallState('outgoing');
      setCallType(type);
      setRemoteUserId(targetUserId);
      setCallerName(targetName);
      setCallerAvatar(targetAvatar);

      createPeer(true, stream, targetUserId);
    } catch (err) {
      console.error('Failed to access media:', err);
      resetCall();
    }
  }, [callState, createPeer, resetCall]);

  // Answer incoming call
  const answerCall = useCallback(async () => {
    if (callState !== 'incoming' || !incomingSignalRef.current) return;

    try {
      const constraints = {
        audio: true,
        video: callType === 'video',
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setLocalStream(stream);
      setCallState('active');

      const pc = createPeer(false, stream, callerId);
      const incomingSignal = incomingSignalRef.current;

      if (pc && incomingSignal && incomingSignal.sdp) {
        // Set the remote offer and create an answer
        await pc.setRemoteDescription(new RTCSessionDescription(incomingSignal.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket?.emit('answerCall', {
          signal: { type: 'answer', sdp: pc.localDescription },
          to: callerId,
        });
      }

      // Start duration timer
      setCallDuration(0);
      durationIntervalRef.current = setInterval(() => {
        setCallDuration((d) => d + 1);
      }, 1000);
    } catch (err) {
      console.error('Failed to access media:', err);
      socket?.emit('rejectCall', { to: callerId });
      resetCall();
    }
  }, [callState, callType, callerId, createPeer, resetCall, socket]);

  // Reject incoming call
  const rejectCall = useCallback(() => {
    if (callerId) {
      socket?.emit('rejectCall', { to: callerId });
    }
    resetCall();
  }, [callerId, resetCall, socket]);

  // End call
  const endCall = useCallback(() => {
    const target = remoteUserId || callerId;
    if (target) {
      socket?.emit('endCall', { to: target });
    }
    resetCall();
  }, [remoteUserId, callerId, resetCall, socket]);

  // Toggle mute
  const toggleMute = useCallback(() => {
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setIsMuted((m) => !m);
    }
  }, [localStream]);

  // Toggle camera
  const toggleCamera = useCallback(() => {
    if (localStream) {
      localStream.getVideoTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setIsCameraOff((c) => !c);
    }
  }, [localStream]);

  // Socket event listeners
  useEffect(() => {
    if (!socket) return;

    const onIncomingCall = ({ signal, from, callerName: name, callType: type }) => {
      console.log('incomingCall received:', { from, name, type });
      if (callState !== 'idle') {
        // Already in a call — auto-reject
        socket.emit('rejectCall', { to: from });
        return;
      }
      incomingSignalRef.current = signal;
      setCallerId(from);
      setCallerName(name || 'Unknown');
      setCallType(type || 'voice');
      setCallState('incoming');
    };

    const onCallAccepted = ({ signal }) => {
      const pc = peerRef.current;
      if (pc && signal && signal.sdp) {
        // Set the remote answer
        pc.setRemoteDescription(new RTCSessionDescription(signal.sdp))
          .catch((err) => console.error('Failed to set remote description:', err));
      }
      setCallState('active');
      setCallDuration(0);
      durationIntervalRef.current = setInterval(() => {
        setCallDuration((d) => d + 1);
      }, 1000);
    };

    const onCallRejected = () => {
      resetCall();
    };

    const onCallEnded = () => {
      resetCall();
    };

    const onIceCandidate = ({ candidate }) => {
      const pc = peerRef.current;
      if (pc && candidate) {
        pc.addIceCandidate(new RTCIceCandidate(candidate))
          .catch((err) => {
            // Ignore ICE candidate errors if connection is already closed
            if (pc.connectionState !== 'closed') {
              console.error('Failed to add ICE candidate:', err);
            }
          });
      }
    };

    socket.on('incomingCall', onIncomingCall);
    socket.on('callAccepted', onCallAccepted);
    socket.on('callRejected', onCallRejected);
    socket.on('callEnded', onCallEnded);
    socket.on('iceCandidate', onIceCandidate);

    return () => {
      socket.off('incomingCall', onIncomingCall);
      socket.off('callAccepted', onCallAccepted);
      socket.off('callRejected', onCallRejected);
      socket.off('callEnded', onCallEnded);
      socket.off('iceCandidate', onIceCandidate);
    };
  }, [socket, callState, resetCall]);

  const value = useMemo(
    () => ({
      callState,
      callType,
      callerId,
      callerName,
      callerAvatar,
      remoteUserId,
      callDuration,
      localStream,
      remoteStream,
      isMuted,
      isCameraOff,
      startCall,
      answerCall,
      rejectCall,
      endCall,
      toggleMute,
      toggleCamera,
    }),
    [
      callState, callType, callerId, callerName, callerAvatar,
      remoteUserId, callDuration, localStream, remoteStream,
      isMuted, isCameraOff, startCall, answerCall, rejectCall,
      endCall, toggleMute, toggleCamera,
    ]
  );

  return (
    <CallContext.Provider value={value}>
      {children}
      {callState !== 'idle' && <CallModal />}
    </CallContext.Provider>
  );
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used within CallProvider');
  }
  return ctx;
}
