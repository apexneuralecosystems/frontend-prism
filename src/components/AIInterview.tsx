import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';

interface TranscriptMessage {
    timestamp: string;
    role: 'user' | 'assistant';
    text: string;
}

export function AIInterview() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const jobId = searchParams.get('job_id');
    const email = searchParams.get('email');

    const [status, setStatus] = useState<'ready' | 'calibration' | 'initializing' | 'connecting' | 'active' | 'reconnecting' | 'ending' | 'complete' | 'error'>('ready');
    const [consentGiven, setConsentGiven] = useState(false);
    // Pre-interview microphone / background-noise check
    const [micCheck, setMicCheck] = useState<'idle' | 'checking' | 'noisy' | 'ok' | 'denied'>('idle');
    const [noiseDb, setNoiseDb] = useState<number | null>(null);
    const [aiSpeaking, setAiSpeaking] = useState(false);
    const [candidateSpeaking, setCandidateSpeaking] = useState(false);
    const [interviewFinishedByAI, setInterviewFinishedByAI] = useState(false);
    const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
    const [interviewInfo, setInterviewInfo] = useState<{ role?: string; company?: string; round?: string } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [interviewStarted, setInterviewStarted] = useState(false);
    const [cameraReady, setCameraReady] = useState(false);
    const [screenShareStopped, setScreenShareStopped] = useState(false);
    const [usedScreenShare, setUsedScreenShare] = useState(false);

    // Calibration state (photos for face/eye review)
    const [calibrationStep, setCalibrationStep] = useState(0);
    const [calibrationImages, setCalibrationImages] = useState<string[]>([]);
    const calibrationStreamRef = useRef<MediaStream | null>(null);
    const calibrationVideoRef = useRef<HTMLVideoElement | null>(null);

    const calibrationLabels = [
        'Face STRAIGHT + Eyes CENTER',
        'Face STRAIGHT + Eyes CENTER (confirm)',
        'Face STRAIGHT + Eyes EXTREME LEFT',
        'Face STRAIGHT + Eyes EXTREME RIGHT',
    ];

    // Refs for WebRTC and media
    const pcRef = useRef<RTCPeerConnection | null>(null);
    const dcRef = useRef<RTCDataChannel | null>(null);
    const micStreamRef = useRef<MediaStream | null>(null);
    const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
    const sessionIdRef = useRef<string | null>(null);
    const reconnectAttemptsRef = useRef<number>(0);
    const reconnectingRef = useRef<boolean>(false);
    const cameraStreamRef = useRef<MediaStream | null>(null);
    const screenStreamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);
    const cameraRecorderRef = useRef<MediaRecorder | null>(null);
    const cameraRecordedChunksRef = useRef<Blob[]>([]);
    const mediaRecorderMimeTypeRef = useRef<string>('video/webm');
    const audioDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
    const liveCameraVideoRef = useRef<HTMLVideoElement | null>(null);
    const transcriptEndRef = useRef<HTMLDivElement>(null);
    /** True when the interview is being ended on purpose (no "connection lost" handling) */
    const intentionalEndRef = useRef<boolean>(false);
    /** Guard: prevent double start (multiple sessions / wrong session_id for save-calibration) */
    const startInProgressRef = useRef<boolean>(false);
    const recordingStartedRef = useRef<boolean>(false);
    const endInterviewRef = useRef<() => void>(() => {});
    // Barge-in filter: only real speech (not a cough/door/background noise) stops the AI
    const aiSpeakingRef = useRef<boolean>(false);
    const bargeInTimerRef = useRef<number | null>(null);

    useEffect(() => {
        if (!token && (!jobId || !email)) {
            setError('This interview link is incomplete. Please open the link from your invitation email.');
            setStatus('error');
            return;
        }
        // On real mobile, media APIs require secure context (HTTPS)
        if (typeof window !== 'undefined' && !window.isSecureContext) {
            setError('Microphone access requires a secure connection (HTTPS). Please open this link using https:// or use a secure network.');
            setStatus('error');
            return;
        }
        // Stay in 'ready' until user taps Start — required for getUserMedia on real mobile (user gesture)
        return () => {
            cleanup();
        };
    }, [token, jobId, email]);

    // Countdown: auto-end the interview when the time limit is reached
    useEffect(() => {
        if (status !== 'active' && status !== 'reconnecting') return;
        const t = setInterval(() => {
            setRemainingSeconds((prev) => {
                if (prev === null) return prev;
                if (prev <= 1) {
                    clearInterval(t);
                    endInterviewRef.current();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(t);
    }, [status]);

    useEffect(() => {
        // Auto-scroll transcript to bottom
        transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript]);

    // Show raw camera feed (no analysis) during interview
    useEffect(() => {
        if ((status === 'connecting' || status === 'active') && cameraReady && cameraStreamRef.current) {
            const v = liveCameraVideoRef.current;
            if (v) {
                v.srcObject = cameraStreamRef.current;
                v.play().catch(() => {});
            }
        }
        return () => {
            const v = liveCameraVideoRef.current;
            if (v) v.srcObject = null;
        };
    }, [status, cameraReady]);

    useEffect(() => {
        if (status !== 'calibration') return;
        const video = calibrationVideoRef.current;
        const stream = calibrationStreamRef.current;
        if (video && stream) {
            video.srcObject = stream;
            video.play().catch(() => {});
        }
        return () => {
            if (video) video.srcObject = null;
        };
    }, [status]);

    /**
     * 3-second background-noise check. The candidate stays silent; we measure the typical
     * (median) mic level after the browser's own noise suppression.
     */
    const NOISY_DB = -45; // dBFS; quiet rooms are usually below -55
    const runMicCheck = async () => {
        setMicCheck('checking');
        setNoiseDb(null);
        let stream: MediaStream | null = null;
        let ctx: AudioContext | null = null;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
            ctx = new AudioContext();
            await ctx.resume();
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 2048;
            ctx.createMediaStreamSource(stream).connect(analyser);
            const buf = new Float32Array(analyser.fftSize);
            const levels: number[] = [];
            const until = Date.now() + 3000;
            while (Date.now() < until) {
                analyser.getFloatTimeDomainData(buf);
                let sum = 0;
                for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
                levels.push(Math.sqrt(sum / buf.length));
                await new Promise((r) => setTimeout(r, 100));
            }
            levels.sort((a, b) => a - b);
            const median = levels[Math.floor(levels.length / 2)] || 0;
            const db = Math.round(20 * Math.log10(median + 1e-8));
            setNoiseDb(db);
            setMicCheck(db > NOISY_DB ? 'noisy' : 'ok');
            return db <= NOISY_DB;
        } catch (e) {
            console.warn('Mic check failed:', e);
            setMicCheck('denied');
            return false;
        } finally {
            stream?.getTracks().forEach((t) => t.stop());
            ctx?.close().catch(() => {});
        }
    };

    const startWithMicCheck = async () => {
        const quiet = await runMicCheck();
        if (quiet) await startCalibration();
    };

    const startCalibration = async () => {
        setStatus('calibration');
        setCalibrationImages([]);
        setCalibrationStep(0);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            calibrationStreamRef.current = stream;
            if (calibrationVideoRef.current) {
                calibrationVideoRef.current.srcObject = stream;
                calibrationVideoRef.current.play().catch(() => {});
            }
        } catch (e: any) {
            console.error('Calibration camera error:', e);
            setError('Camera access is required for calibration. Please allow camera access.');
            setStatus('error');
        }
    };

    const captureCalibrationImage = () => {
        const video = calibrationVideoRef.current;
        if (!video || video.readyState < 2) return;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0);
        const base64 = canvas.toDataURL('image/jpeg', 0.85);
        const newImages = [...calibrationImages, base64];
        setCalibrationImages(newImages);
        setCalibrationStep(Math.min(calibrationStep + 1, 3));
    };

    const retakeCalibration = () => {
        setCalibrationImages([]);
        setCalibrationStep(0);
    };

    const proceedToInterview = async () => {
        if (calibrationImages.length < 4) return;
        if (calibrationStreamRef.current) {
            calibrationStreamRef.current.getTracks().forEach((t) => t.stop());
            calibrationStreamRef.current = null;
        }
        await initializeInterview(calibrationImages);
    };

    const initializeInterview = async (calibrationImagesToSave?: string[]) => {
        if (startInProgressRef.current) return;
        startInProgressRef.current = true;
        try {
            setStatus('initializing');
            
            // Start interview session
            const response = await fetch(`${API_BASE_URL}/api/ai-interview/start`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(token ? { token } : { job_id: jobId, email })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                if (response.status === 400 && errorData.detail?.includes('already completed')) {
                    throw new Error('This interview has already been completed. Each interview link can only be used once.');
                }
                throw new Error(errorData.detail || 'Failed to start interview session');
            }

            const data = await response.json();
            setSessionId(data.session_id);
            sessionIdRef.current = data.session_id;
            setRemainingSeconds(typeof data.remaining_seconds === 'number' ? data.remaining_seconds : null);
            setInterviewInfo({ role: data.role, company: data.company, round: data.round });

            // Save calibration images for face/eye review (best-effort; don't block interview on 404)
            if (calibrationImagesToSave && calibrationImagesToSave.length === 4) {
                const saveCalibration = async (sid: string): Promise<boolean> => {
                    const res = await fetch(`${API_BASE_URL}/api/ai-interview/save-calibration`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ session_id: sid, images: calibrationImagesToSave }),
                    });
                    return res.ok;
                };
                try {
                    let ok = await saveCalibration(data.session_id);
                    if (!ok) {
                        await new Promise((r) => setTimeout(r, 500));
                        ok = await saveCalibration(data.session_id);
                    }
                    if (!ok) console.warn('Calibration images could not be saved; interview will continue.');
                } catch (calibErr) {
                    console.warn('Failed to save calibration images:', calibErr);
                }
            }

            // Request microphone and screen permissions
            await setupMedia();

            // Connect to the AI interviewer (WebRTC)
            await connectRealtime(data.session_id);

        } catch (err: any) {
            console.error('Error initializing interview:', err);
            setError(err.message || 'Failed to initialize interview');
            setStatus('error');
        } finally {
            startInProgressRef.current = false;
        }
    };

    const setupMedia = async () => {
        try {
            setStatus('connecting');
            const supportsScreenShare = typeof navigator.mediaDevices?.getDisplayMedia === 'function';

            let screenStream: MediaStream | null = null;
            let micStream: MediaStream;
            let cameraStream: MediaStream | null = null;

            // --- Desktop: optional screen share (getDisplayMedia supported) ---
            if (supportsScreenShare) {
                try {
                    screenStream = await navigator.mediaDevices.getDisplayMedia({
                        video: {
                            mediaSource: 'screen',
                            displaySurface: 'monitor'
                        } as any,
                        audio: true
                    });
                    const videoTrack = screenStream.getVideoTracks()[0];
                    if (videoTrack) {
                        const settings = videoTrack.getSettings();
                        if ((settings as any).displaySurface !== 'monitor') {
                            screenStream.getTracks().forEach(track => track.stop());
                            throw new Error('REQUIRED: You must share your ENTIRE SCREEN (not a window or browser tab). Please select "Entire Screen" or "Screen 1/2/3".');
                        }
                    }
                    const audioTracks = screenStream.getAudioTracks();
                    if (audioTracks.length === 0) {
                        screenStream.getTracks().forEach(track => track.stop());
                        throw new Error('REQUIRED: Share your screen WITH AUDIO. Check "Share audio" when sharing.');
                    }
                    if (videoTrack) {
                        videoTrack.onended = () => setScreenShareStopped(true);
                    }
                    screenStreamRef.current = screenStream;
                    setUsedScreenShare(true);
                    console.log('✅ Screen sharing enabled (desktop)');
                } catch (screenErr: any) {
                    console.error('Screen sharing error:', screenErr);
                    throw new Error(screenErr.message || 'You must share your ENTIRE SCREEN with audio to start the interview.');
                }
            } else {
                console.log('📱 Screen share not supported (e.g. mobile) — using mic + camera only');
            }

            // --- Microphone (required on both desktop and mobile) ---
            micStream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
            micStreamRef.current = micStream;
            console.log('✅ Microphone access granted');

            // --- Camera: HD full resolution for separate recording ---
            try {
                try {
                    cameraStream = await navigator.mediaDevices.getUserMedia({
                        video: {
                            width: { ideal: 1280, min: 640 },
                            height: { ideal: 720, min: 480 },
                        },
                    });
                } catch (firstErr) {
                    // The camera can still be busy right after the calibration photos (or not support HD).
                    // Wait a moment and retry once with relaxed settings before giving up.
                    console.warn('Camera first attempt failed, retrying:', firstErr);
                    await new Promise((r) => setTimeout(r, 800));
                    cameraStream = await navigator.mediaDevices.getUserMedia({
                        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
                    });
                }
                cameraStreamRef.current = cameraStream;
                setCameraReady(true);
                console.log('✅ Camera access granted (HD)');
            } catch (cameraErr) {
                console.warn('Camera not available or denied:', cameraErr);
                if (supportsScreenShare) {
                    throw new Error('Please grant microphone and camera permissions to continue.');
                }
                // On mobile, camera is optional — continue with mic only
            }

            // Audio context and AI audio destination
            const audioContext = new AudioContext();
            audioContextRef.current = audioContext;
            // Required on iOS: resume after user gesture so playback works
            await audioContext.resume();
            const aiAudioDestination = audioContext.createMediaStreamDestination();
            audioDestinationRef.current = aiAudioDestination;

            // Main recording: screen (desktop) or camera (mobile) + mic + AI audio
            const mainVideoTracks = screenStream
                ? screenStream.getVideoTracks()
                : cameraStream
                    ? cameraStream.getVideoTracks()
                    : [];
            const combinedStream = new MediaStream([
                ...mainVideoTracks,
                ...micStream.getAudioTracks(),
                ...aiAudioDestination.stream.getAudioTracks()
            ]);

            const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
                ? 'video/webm;codecs=vp9,opus'
                : MediaRecorder.isTypeSupported('video/webm')
                    ? 'video/webm'
                    : 'audio/webm';
            mediaRecorderMimeTypeRef.current = mimeType;
            const mediaRecorder = new MediaRecorder(combinedStream, { mimeType });
            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    recordedChunksRef.current.push(event.data);
                }
            };
            mediaRecorderRef.current = mediaRecorder;

            // Camera recording: raw HD (set up when interview starts)
            cameraRecorderRef.current = null;
            console.log('✅ Media setup complete');
        } catch (err: any) {
            if (screenStreamRef.current) {
                screenStreamRef.current.getTracks().forEach(t => t.stop());
                screenStreamRef.current = null;
            }
            if (cameraStreamRef.current) {
                cameraStreamRef.current.getTracks().forEach((t) => t.stop());
                cameraStreamRef.current = null;
                setCameraReady(false);
            }
            console.error('Media setup error:', err);
            throw new Error(err.message || 'Please grant microphone (and camera on mobile) to continue.');
        }
    };

    const startRecordersOnce = () => {
        if (recordingStartedRef.current) return;
        recordingStartedRef.current = true;
        if (mediaRecorderRef.current) {
            recordedChunksRef.current = [];
            mediaRecorderRef.current.start(1000);
            setIsRecording(true);
        }
        // Separate raw camera recording (used for face/eye review)
        setTimeout(() => {
            const stream = cameraStreamRef.current;
            if (stream && mediaRecorderMimeTypeRef.current) {
                try {
                    const rec = new MediaRecorder(stream, { mimeType: mediaRecorderMimeTypeRef.current });
                    rec.ondataavailable = (e) => {
                        if (e.data.size > 0) cameraRecordedChunksRef.current.push(e.data);
                    };
                    cameraRecordedChunksRef.current = [];
                    rec.start(1000);
                    cameraRecorderRef.current = rec;
                } catch (e) {
                    console.warn('Camera recording could not start:', e);
                }
            }
        }, 800);
    };

    const closePeer = () => {
        try { dcRef.current?.close(); } catch (_e) { /* ignore */ }
        try { pcRef.current?.close(); } catch (_e) { /* ignore */ }
        dcRef.current = null;
        pcRef.current = null;
    };

    /**
     * WebRTC connection to the AI interviewer.
     * Mic audio goes straight to OpenAI; the AI voice comes back as an audio track.
     * Our backend only exchanges the SDP offer/answer (it keeps the API key) and saves the transcript.
     */
    const connectRealtime = async (sid: string) => {
        if (!micStreamRef.current) throw new Error('Microphone is not available.');
        setStatus((prev) => (prev === 'reconnecting' ? prev : 'connecting'));

        const pc = new RTCPeerConnection();
        pcRef.current = pc;

        // AI voice -> speakers (+ into the recording)
        pc.ontrack = (e) => {
            const [remoteStream] = e.streams;
            if (!remoteStream) return;
            if (!remoteAudioRef.current) {
                remoteAudioRef.current = new Audio();
                remoteAudioRef.current.autoplay = true;
            }
            remoteAudioRef.current.srcObject = remoteStream;
            remoteAudioRef.current.play().catch(() => {});
            const ctx = audioContextRef.current;
            const dest = audioDestinationRef.current;
            if (ctx && dest) {
                try { ctx.createMediaStreamSource(remoteStream).connect(dest); } catch (_e) { /* ignore */ }
            }
        };

        // Candidate mic -> AI
        micStreamRef.current.getAudioTracks().forEach((track) => pc.addTrack(track, micStreamRef.current!));

        // Events channel (transcripts, speaking indicators)
        const dc = pc.createDataChannel('oai-events');
        dcRef.current = dc;
        dc.onopen = () => {
            reconnectAttemptsRef.current = 0;
            reconnectingRef.current = false;
            setStatus('active');
            setInterviewStarted(true);
            startRecordersOnce();
            // Ask the AI to speak first (greeting / welcome back)
            dc.send(JSON.stringify({ type: 'response.create' }));
        };
        dc.onmessage = (e) => {
            try { handleRealtimeEvent(JSON.parse(e.data)); } catch (_err) { /* ignore */ }
        };

        pc.onconnectionstatechange = () => {
            const st = pc.connectionState;
            if ((st === 'failed' || st === 'disconnected') && !intentionalEndRef.current && pcRef.current === pc) {
                handleConnectionLost();
            }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const res = await fetch(`${API_BASE_URL}/api/ai-interview/rtc-connect`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sid, sdp: offer.sdp }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            closePeer();
            throw new Error(err.detail || 'Could not connect to the AI interviewer.');
        }
        const { sdp } = await res.json();
        await pc.setRemoteDescription({ type: 'answer', sdp });
    };

    const handleConnectionLost = async () => {
        if (reconnectingRef.current || intentionalEndRef.current) return;
        reconnectingRef.current = true;
        setStatus('reconnecting');
        setAiSpeaking(false);
        closePeer();
        const sid = sessionIdRef.current;
        while (reconnectAttemptsRef.current < 3 && !intentionalEndRef.current) {
            reconnectAttemptsRef.current += 1;
            await new Promise((r) => setTimeout(r, 2000 * reconnectAttemptsRef.current));
            try {
                if (!sid) break;
                await connectRealtime(sid);
                return; // dc.onopen switches status back to 'active'
            } catch (e) {
                console.warn('Reconnect attempt failed:', e);
            }
        }
        reconnectingRef.current = false;
        if (!intentionalEndRef.current) {
            setError('Your connection was lost. Please check your internet and open the interview link again — you will continue where you left off.');
            setStatus('error');
        }
    };

    const handleRealtimeEvent = (ev: any) => {
        switch (ev.type) {
            case 'input_audio_buffer.speech_started':
                setCandidateSpeaking(true);
                // The AI is talking: stop it only if the candidate keeps speaking (~0.7s),
                // so short noises (cough, door, keyboard, background voices) don't cut it off.
                if (aiSpeakingRef.current && bargeInTimerRef.current === null) {
                    bargeInTimerRef.current = window.setTimeout(() => {
                        bargeInTimerRef.current = null;
                        const dc = dcRef.current;
                        if (dc && dc.readyState === 'open' && aiSpeakingRef.current) {
                            dc.send(JSON.stringify({ type: 'response.cancel' }));
                            dc.send(JSON.stringify({ type: 'output_audio_buffer.clear' }));
                            aiSpeakingRef.current = false;
                            setAiSpeaking(false);
                        }
                    }, 700);
                }
                break;
            case 'input_audio_buffer.speech_stopped':
                setCandidateSpeaking(false);
                if (bargeInTimerRef.current !== null) {
                    window.clearTimeout(bargeInTimerRef.current);  // it was only a short noise
                    bargeInTimerRef.current = null;
                }
                break;
            case 'output_audio_buffer.started':
                aiSpeakingRef.current = true;
                setAiSpeaking(true);
                break;
            case 'conversation.item.input_audio_transcription.completed': {
                const text = (ev.transcript || '').trim();
                if (text) {
                    setTranscript((prev) => [...prev, { timestamp: new Date().toISOString(), role: 'user', text }]);
                }
                break;
            }
            case 'response.output_audio_transcript.delta':
            case 'response.audio_transcript.delta': {
                aiSpeakingRef.current = true;
                setAiSpeaking(true);
                const delta = ev.delta || '';
                setTranscript((prev) => {
                    const last = prev[prev.length - 1];
                    if (last && last.role === 'assistant' && (last as any).streaming) {
                        return [...prev.slice(0, -1), { ...last, text: last.text + delta }];
                    }
                    return [...prev, { timestamp: new Date().toISOString(), role: 'assistant', text: delta, streaming: true } as any];
                });
                break;
            }
            case 'response.output_audio_transcript.done':
            case 'response.audio_transcript.done': {
                const full = (ev.transcript || '') as string;
                setTranscript((prev) => {
                    const last = prev[prev.length - 1];
                    if (last && last.role === 'assistant' && (last as any).streaming) {
                        return [...prev.slice(0, -1), { timestamp: last.timestamp, role: 'assistant', text: full || last.text }];
                    }
                    return full ? [...prev, { timestamp: new Date().toISOString(), role: 'assistant', text: full }] : prev;
                });
                if (/interview is now complete/i.test(full)) setInterviewFinishedByAI(true);
                break;
            }
            case 'output_audio_buffer.stopped':
            case 'output_audio_buffer.cleared':
                aiSpeakingRef.current = false;
                setAiSpeaking(false);
                break;
            case 'response.done':
                // audio may still be playing; output_audio_buffer.stopped marks the real end
                break;
            case 'error':
                console.warn('Realtime error:', ev.error);
                break;
            default:
                break;
        }
    };

    const endInterview = async () => {
        if (intentionalEndRef.current) return;
        try {
            intentionalEndRef.current = true;
            setStatus('ending');

            // 1. End voice agent first: close the WebRTC call and stop AI audio
            closePeer();
            if (remoteAudioRef.current) {
                remoteAudioRef.current.pause();
                remoteAudioRef.current.srcObject = null;
            }
            if (micStreamRef.current) {
                micStreamRef.current.getTracks().forEach((t) => t.stop());
                micStreamRef.current = null;
            }

            // 2. Stop recorders first (before stopping streams)
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                mediaRecorderRef.current.stop();
                setIsRecording(false);
            }
            if (cameraRecorderRef.current && cameraRecorderRef.current.state !== 'inactive') {
                cameraRecorderRef.current.stop();
            }

            // 3. Stop camera and screen streams
            if (screenStreamRef.current) {
                screenStreamRef.current.getTracks().forEach((t) => t.stop());
                screenStreamRef.current = null;
            }
            if (cameraStreamRef.current) {
                cameraStreamRef.current.getTracks().forEach((t) => t.stop());
                cameraStreamRef.current = null;
            }

            // 4. Wait for recordings to finalize
            await new Promise(resolve => setTimeout(resolve, 1500));

            // 5. Upload recordings
            await uploadRecording();
            await uploadCameraRecording();

            // 6. Mark interview as complete
            await fetch(`${API_BASE_URL}/api/ai-interview/complete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ session_id: sessionIdRef.current || sessionId })
            });

            setStatus('complete');

        } catch (err: any) {
            console.error('Error ending interview:', err);
            setError('Error ending interview: ' + err.message);
        }
    };

    endInterviewRef.current = endInterview;

    const uploadRecording = async () => {
        try {
            if (recordedChunksRef.current.length === 0) {
                console.warn('No recording data to upload');
                return;
            }

            const mimeType = mediaRecorderMimeTypeRef.current || 'video/webm';
            const blob = new Blob(recordedChunksRef.current, { type: mimeType });
            const formData = new FormData();
            formData.append('file', blob, `interview_${sessionId}.webm`);
            formData.append('session_id', sessionId || '');

            const response = await fetch(`${API_BASE_URL}/api/ai-interview/save-recording`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('Failed to upload recording');
            }

            console.log('✅ Main recording uploaded successfully');
        } catch (err) {
            console.error('Error uploading recording:', err);
        }
    };

    const uploadCameraRecording = async () => {
        try {
            if (cameraRecordedChunksRef.current.length === 0) {
                return;
            }
            const mimeType = mediaRecorderMimeTypeRef.current || 'video/webm';
            const blob = new Blob(cameraRecordedChunksRef.current, { type: mimeType });
            const formData = new FormData();
            formData.append('file', blob, `camera_${sessionId}.webm`);
            formData.append('session_id', sessionId || '');
            formData.append('live_tracked', 'false');

            const response = await fetch(`${API_BASE_URL}/api/ai-interview/save-camera-recording`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('Failed to upload camera recording');
            }
            console.log('✅ Camera recording uploaded (face/eye tracking)');
        } catch (err) {
            console.error('Error uploading camera recording:', err);
        }
    };

    const cleanup = () => {
        if (calibrationStreamRef.current) {
            calibrationStreamRef.current.getTracks().forEach((t) => t.stop());
            calibrationStreamRef.current = null;
        }
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }
        if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach((t) => t.stop());
            cameraStreamRef.current = null;
        }
        closePeer();
        if (micStreamRef.current) {
            micStreamRef.current.getTracks().forEach((t) => t.stop());
            micStreamRef.current = null;
        }
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
        if (audioContextRef.current) {
            audioContextRef.current.close();
        }
    };

    const formatTime = (isoString: string) => {
        const date = new Date(isoString);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };

    // Start screen: user must tap to allow mic (required on real mobile)
    if (status === 'ready') {
        return (
            <div style={{
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
            }}>
                <div style={{
                    background: 'white',
                    borderRadius: '20px',
                    padding: '40px',
                    maxWidth: '440px',
                    width: '100%',
                    textAlign: 'center',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
                }}>
                    <div style={{ fontSize: '56px', marginBottom: '20px' }}>🎤</div>
                    <h2 style={{ color: '#1e293b', marginBottom: '12px', fontSize: '22px', fontWeight: '700' }}>
                        AI Interview
                    </h2>
                    <p style={{ color: '#64748b', marginBottom: '28px', fontSize: '15px', lineHeight: 1.5 }}>
                        When you tap Start, we'll check your microphone for 3 seconds, then take 4 calibration photos for face and eye tracking.
                    </p>
                    <div style={{ textAlign: 'left', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '12px 14px', marginBottom: '16px', fontSize: '13px', color: '#1e3a8a', lineHeight: 1.6 }}>
                        <strong>For the best interview:</strong>
                        <div>🎧 Use earphones or a headset (stops echo)</div>
                        <div>🤫 Sit in a quiet room - no TV, music or people talking</div>
                        <div>⏸️ Take your time - the interviewer waits until you finish</div>
                    </div>
                    {micCheck === 'checking' && (
                        <div role="status" style={{ background: '#f1f5f9', borderRadius: '12px', padding: '12px', marginBottom: '16px', fontSize: '14px', color: '#334155' }}>
                            🎙️ Checking your microphone… please stay silent for 3 seconds.
                        </div>
                    )}
                    {micCheck === 'noisy' && (
                        <div role="alert" style={{ background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: '12px', padding: '12px', marginBottom: '16px', fontSize: '14px', color: '#92400e', textAlign: 'left' }}>
                            <strong>It's quite noisy around you</strong>{noiseDb !== null ? ` (${noiseDb} dB)` : ''}. Background sound can confuse the AI interviewer.
                            Please move to a quieter place or use earphones, then check again.
                            <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                                <button type="button" onClick={startWithMicCheck} style={{ background: '#f59e0b', color: 'white', border: 'none', borderRadius: '8px', padding: '8px 14px', fontWeight: 700, cursor: 'pointer' }}>Check again</button>
                                <button type="button" onClick={startCalibration} style={{ background: 'white', color: '#92400e', border: '1px solid #f59e0b', borderRadius: '8px', padding: '8px 14px', fontWeight: 600, cursor: 'pointer' }}>Continue anyway</button>
                            </div>
                        </div>
                    )}
                    {micCheck === 'denied' && (
                        <div role="alert" style={{ background: '#fee2e2', borderRadius: '12px', padding: '12px', marginBottom: '16px', fontSize: '14px', color: '#991b1b' }}>
                            We couldn't access your microphone. Please allow microphone access in your browser and try again.
                        </div>
                    )}
                    <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', textAlign: 'left', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px', marginBottom: '20px', cursor: 'pointer' }}>
                        <input
                            type="checkbox"
                            checked={consentGiven}
                            onChange={(e) => setConsentGiven(e.target.checked)}
                            style={{ marginTop: '3px', width: '18px', height: '18px', flexShrink: 0 }}
                            aria-label="I agree to be recorded"
                        />
                        <span style={{ color: '#334155', fontSize: '13px', lineHeight: 1.5 }}>
                            I understand this interview is conducted by an AI interviewer and that my <strong>audio, camera, screen and transcript will be recorded</strong> and reviewed by the hiring team for this job only.
                        </span>
                    </label>
                    <button
                        type="button"
                        onClick={startWithMicCheck}
                        disabled={!consentGiven || micCheck === 'checking'}
                        style={{
                            opacity: consentGiven && micCheck !== 'checking' ? 1 : 0.5,
                            cursor: consentGiven && micCheck !== 'checking' ? 'pointer' : 'not-allowed',
                            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '12px',
                            padding: '16px 32px',
                            fontSize: '17px',
                            fontWeight: '700',
                            
                            boxShadow: '0 6px 20px rgba(102, 126, 234, 0.4)',
                            width: '100%'
                        }}
                    >
                        Start interview
                    </button>
                </div>
            </div>
        );
    }

    if (status === 'calibration') {
        return (
            <div style={{
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
            }}>
                <div style={{
                    background: 'white',
                    borderRadius: '20px',
                    padding: '32px',
                    maxWidth: '560px',
                    width: '100%',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
                }}>
                    <h2 style={{ color: '#1e293b', marginBottom: '8px', fontSize: '22px', fontWeight: '700', textAlign: 'center' }}>
                        Calibration
                    </h2>
                    <p style={{ color: '#64748b', marginBottom: '20px', fontSize: '14px', textAlign: 'center', lineHeight: 1.5 }}>
                        These photos will be used to calibrate face and eye tracking when your interview is reviewed.
                    </p>
                    <p style={{
                        color: '#667eea',
                        marginBottom: '16px',
                        fontSize: '15px',
                        fontWeight: '600',
                        textAlign: 'center',
                        background: '#f0f4ff',
                        padding: '12px',
                        borderRadius: '8px'
                    }}>
                        Step {calibrationStep + 1} of 4: {calibrationLabels[calibrationStep]}
                    </p>

                    <div style={{
                        position: 'relative',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        background: '#111',
                        width: '100%',
                        aspectRatio: '4/3',
                        marginBottom: '20px'
                    }}>
                        <video
                            ref={calibrationVideoRef}
                            autoPlay
                            muted
                            playsInline
                            style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                transform: 'scaleX(-1)'
                            }}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginBottom: '16px' }}>
                        <button
                            type="button"
                            onClick={captureCalibrationImage}
                            disabled={calibrationImages.length >= 4}
                            style={{
                                background: calibrationImages.length >= 4 ? '#94a3b8' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '12px',
                                padding: '12px 24px',
                                fontSize: '15px',
                                fontWeight: '600',
                                cursor: calibrationImages.length >= 4 ? 'not-allowed' : 'pointer',
                                boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
                            }}
                        >
                            Capture
                        </button>
                        <button
                            type="button"
                            onClick={retakeCalibration}
                            disabled={calibrationImages.length === 0}
                            style={{
                                background: calibrationImages.length === 0 ? '#e2e8f0' : '#64748b',
                                color: 'white',
                                border: 'none',
                                borderRadius: '12px',
                                padding: '12px 24px',
                                fontSize: '15px',
                                fontWeight: '600',
                                cursor: calibrationImages.length === 0 ? 'not-allowed' : 'pointer'
                            }}
                        >
                            Retake
                        </button>
                    </div>

                    {calibrationImages.length > 0 && (
                        <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', marginBottom: '16px' }}>
                            Captured: {calibrationImages.length} of 4
                        </p>
                    )}

                    <button
                        type="button"
                        onClick={proceedToInterview}
                        disabled={calibrationImages.length < 4 || status === 'initializing' || status === 'connecting'}
                        style={{
                            background: calibrationImages.length < 4 || status === 'initializing' || status === 'connecting' ? '#e2e8f0' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            color: calibrationImages.length < 4 || status === 'initializing' || status === 'connecting' ? '#94a3b8' : 'white',
                            border: 'none',
                            borderRadius: '12px',
                            padding: '14px 28px',
                            fontSize: '16px',
                            fontWeight: '700',
                            cursor: calibrationImages.length < 4 || status === 'initializing' || status === 'connecting' ? 'not-allowed' : 'pointer',
                            boxShadow: calibrationImages.length >= 4 && status !== 'initializing' && status !== 'connecting' ? '0 6px 20px rgba(16, 185, 129, 0.4)' : 'none',
                            width: '100%'
                        }}
                    >
                        Start Interview
                    </button>
                </div>
            </div>
        );
    }

    if (status === 'error') {
        return (
            <div style={{
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
            }}>
                <div style={{
                    background: 'white',
                    borderRadius: '20px',
                    padding: '40px',
                    maxWidth: '500px',
                    width: '100%',
                    textAlign: 'center',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
                }}>
                    <div style={{ fontSize: '64px', marginBottom: '20px' }}>
                        {error?.includes('already completed') ? '🔒' : '❌'}
                    </div>
                    <h2 style={{ color: '#dc2626', marginBottom: '16px', fontSize: '24px', fontWeight: '700' }}>
                        {error?.includes('already completed') ? 'Interview Already Completed' : 'Interview Error'}
                    </h2>
                    <p style={{ color: '#6b7280', marginBottom: '24px', fontSize: '16px' }}>
                        {error || 'An unexpected error occurred'}
                    </p>
                    <button
                        onClick={() => navigate('/')}
                        style={{
                            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '12px',
                            padding: '14px 28px',
                            fontSize: '16px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            boxShadow: '0 6px 20px rgba(102, 126, 234, 0.4)'
                        }}
                    >
                        Return to Home
                    </button>
                </div>
            </div>
        );
    }

    if (status === 'complete') {
        return (
            <div style={{
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
            }}>
                <div style={{
                    background: 'white',
                    borderRadius: '20px',
                    padding: '40px',
                    maxWidth: '500px',
                    width: '100%',
                    textAlign: 'center',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
                }}>
                    <div style={{ fontSize: '64px', marginBottom: '20px' }}>✅</div>
                    <h2 style={{ color: '#059669', marginBottom: '16px', fontSize: '24px', fontWeight: '700' }}>
                        Interview Complete!
                    </h2>
                    <p style={{ color: '#6b7280', marginBottom: '16px', fontSize: '16px' }}>
                        Thank you for completing the AI interview. Your responses have been recorded and will be reviewed by the hiring team.
                    </p>
                    <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '24px' }}>
                        You can close this tab now.
                    </p>
                    <button
                        onClick={() => navigate('/')}
                        style={{
                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '12px',
                            padding: '14px 28px',
                            fontSize: '16px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            boxShadow: '0 6px 20px rgba(16, 185, 129, 0.4)',
                            transition: 'all 0.2s'
                        }}
                    >
                        Return to Home
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div style={{
            height: '100vh',
            minHeight: '100vh',
            maxHeight: '100vh',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
            display: 'flex',
            flexDirection: 'column'
        }}>
            {/* Header - fixed */}
            <div className="ai-header" style={{
                flexShrink: 0,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                padding: '24px 32px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{
                        width: '48px',
                        height: '48px',
                        background: 'rgba(255, 255, 255, 0.2)',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '24px'
                    }}>
                        🤖
                    </div>
                    <div>
                        <h1 style={{ margin: 0, color: 'white', fontSize: '24px', fontWeight: '700' }}>
                            AI Interview{interviewInfo?.role ? ` — ${interviewInfo.role}` : ''}
                        </h1>
                        <p style={{ margin: 0, color: 'rgba(255, 255, 255, 0.8)', fontSize: '14px' }}>
                            {status === 'initializing' && 'Initializing...'}
                            {status === 'connecting' && 'Connecting...'}
                            {status === 'active' && isRecording && '🔴 Recording'}
                            {status === 'reconnecting' && '🟡 Connection lost — reconnecting...'}
                            {remainingSeconds !== null && (status === 'active' || status === 'reconnecting') && (
                                <span style={{ marginLeft: '10px' }}>⏱ {Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')} left</span>
                            )}
                            {status === 'ending' && 'Ending interview...'}
                        </p>
                    </div>
                </div>
                {(status === 'active' || status === 'reconnecting') && (
                    <button
                        onClick={endInterview}
                        style={{
                            background: '#dc2626',
                            color: 'white',
                            border: 'none',
                            borderRadius: '12px',
                            padding: '12px 24px',
                            fontSize: '16px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            boxShadow: '0 4px 12px rgba(220, 38, 38, 0.4)',
                            transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = '#b91c1c';
                            e.currentTarget.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = '#dc2626';
                            e.currentTarget.style.transform = 'translateY(0)';
                        }}
                    >
                        End Interview
                    </button>
                )}
            </div>

            {status === 'active' && (
                <div className="ai-speaking-bar" style={{
                    flexShrink: 0,
                    background: aiSpeaking ? '#ede9fe' : candidateSpeaking ? '#dcfce7' : '#f1f5f9',
                    padding: '10px 32px',
                    textAlign: 'center',
                    fontSize: '14px',
                    fontWeight: 600,
                    color: aiSpeaking ? '#5b21b6' : candidateSpeaking ? '#166534' : '#475569'
                }}>
                    {aiSpeaking ? '🤖 Interviewer is speaking...' : candidateSpeaking ? '🎙️ Listening to you...' : '🎙️ Your turn — speak when ready'}
                </div>
            )}

            {interviewFinishedByAI && status === 'active' && (
                <div style={{
                    flexShrink: 0,
                    background: '#d1fae5',
                    borderBottom: '2px solid #10b981',
                    padding: '12px 32px',
                    textAlign: 'center',
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#065f46'
                }}>
                    ✅ The interviewer has finished. Click <strong>End Interview</strong> to submit your interview.
                </div>
            )}

            {usedScreenShare && screenShareStopped && (status === 'connecting' || status === 'active') && (
                <div style={{
                    flexShrink: 0,
                    background: '#fef3c7',
                    borderBottom: '2px solid #f59e0b',
                    padding: '12px 32px',
                    textAlign: 'center',
                    fontSize: '15px',
                    fontWeight: '600',
                    color: '#92400e'
                }}>
                    ⚠️ You stopped screen sharing. Please keep sharing until you end the interview.
                </div>
            )}

            {/* Main Content - fills remaining space, no page scroll */}
            <div className="ai-main" style={{
                flex: 1,
                minHeight: 0,
                display: 'flex',
                padding: '32px',
                gap: '32px',
                overflow: 'hidden',
                alignSelf: 'stretch'
            }}>
                {/* Transcript Panel - only scrollable area */}
                <div className="ai-transcript" style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 0,
                    background: 'white',
                    borderRadius: '20px',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
                    overflow: 'hidden'
                }}>
                    <h3 style={{
                        margin: '0 0 20px 0',
                        flexShrink: 0,
                        fontSize: '20px',
                        fontWeight: '700',
                        color: '#1e293b',
                        borderBottom: '2px solid #e2e8f0',
                        paddingBottom: '12px'
                    }}>
                        📝 Interview Transcript
                    </h3>
                    <div style={{
                        flex: 1,
                        minHeight: 0,
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '16px'
                    }}>
                        {transcript.length === 0 && (
                            <div style={{
                                textAlign: 'center',
                                color: '#9ca3af',
                                padding: '40px',
                                fontSize: '15px'
                            }}>
                                {status === 'active' 
                                    ? 'The interview will begin shortly. Please speak clearly when prompted.'
                                    : 'Initializing interview...'}
                            </div>
                        )}
                        {transcript.map((msg, idx) => (
                            <div key={idx} style={{
                                display: 'flex',
                                gap: '12px',
                                alignItems: 'flex-start',
                                padding: '12px',
                                background: msg.role === 'assistant' ? 'linear-gradient(to right, #f0f7ff, #e0f2fe)' : 'linear-gradient(to right, #f9fafb, #f3f4f6)',
                                borderRadius: '12px',
                                borderLeft: `4px solid ${msg.role === 'assistant' ? '#667eea' : '#10b981'}`
                            }}>
                                <div style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    background: msg.role === 'assistant' ? '#667eea' : '#10b981',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '16px',
                                    flexShrink: 0
                                }}>
                                    {msg.role === 'assistant' ? '🤖' : '👤'}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{
                                        fontSize: '12px',
                                        color: '#6b7280',
                                        marginBottom: '4px',
                                        fontWeight: '600'
                                    }}>
                                        {msg.role === 'assistant' ? 'AI Interviewer' : 'You'} • {formatTime(msg.timestamp)}
                                    </div>
                                    <div style={{
                                        fontSize: '15px',
                                        color: '#1e293b',
                                        lineHeight: '1.6',
                                        wordWrap: 'break-word'
                                    }}>
                                        {msg.text}
                                    </div>
                                </div>
                            </div>
                        ))}
                        <div ref={transcriptEndRef} />
                    </div>
                </div>

                {/* Info Panel - fixed; camera, status, tips */}
                <div className="ai-side" style={{
                    width: '320px',
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '24px',
                    overflow: 'hidden'
                }}>
                    {/* Live camera self-view - flexShrink 0 so it never collapses */}
                    {(status === 'connecting' || status === 'active') && cameraReady && cameraStreamRef.current && (
                        <div style={{
                            flexShrink: 0,
                            background: 'white',
                            borderRadius: '20px',
                            padding: '16px',
                            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
                            overflow: 'hidden'
                        }}>
                            <h4 style={{
                                margin: '0 0 12px 0',
                                fontSize: '14px',
                                fontWeight: '700',
                                color: '#1e293b'
                            }}>
                                📹 You
                            </h4>
                            <div style={{
                                position: 'relative',
                                borderRadius: '12px',
                                overflow: 'hidden',
                                background: '#111',
                                width: '100%',
                                height: '180px',
                                minHeight: '180px'
                            }}>
                                <video
                                    ref={liveCameraVideoRef}
                                    autoPlay
                                    muted
                                    playsInline
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        transform: 'scaleX(-1)'
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Interview Status - compact (commented out for now) */}
                    {/* <div style={{
                        flexShrink: 0,
                        background: 'white',
                        borderRadius: '16px',
                        padding: '12px 16px',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)'
                    }}>
                        <h4 style={{
                            margin: '0 0 8px 0',
                            fontSize: '13px',
                            fontWeight: '700',
                            color: '#1e293b'
                        }}>
                            Interview Status
                        </h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '6px 10px',
                                background: status === 'active' ? '#d1fae5' : '#e0f2fe',
                                borderRadius: '8px'
                            }}>
                                <div style={{
                                    width: '6px',
                                    height: '6px',
                                    borderRadius: '50%',
                                    background: status === 'active' ? '#10b981' : '#3b82f6'
                                }} />
                                <span style={{
                                    fontSize: '12px',
                                    fontWeight: '600',
                                    color: status === 'active' ? '#065f46' : '#1e40af'
                                }}>
                                    {status === 'initializing' && 'Initializing'}
                                    {status === 'connecting' && 'Connecting'}
                                    {status === 'active' && 'In Progress'}
                                    {status === 'ending' && 'Ending'}
                                </span>
                            </div>
                            {isRecording && (
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '6px 10px',
                                    background: '#fee2e2',
                                    borderRadius: '8px'
                                }}>
                                    <div style={{
                                        width: '6px',
                                        height: '6px',
                                        borderRadius: '50%',
                                        background: '#dc2626',
                                        animation: 'pulse 2s infinite'
                                    }} />
                                    <span style={{ fontSize: '12px', fontWeight: '600', color: '#991b1b' }}>
                                        Recording
                                    </span>
                                </div>
                            )}
                        </div>
                    </div> */}

                    {/* Interview Tips - scrollable */}
                    <div style={{
                        flex: 1,
                        minHeight: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        background: 'white',
                        borderRadius: '20px',
                        padding: '24px',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
                        overflow: 'hidden'
                    }}>
                        <h4 style={{
                            margin: '0 0 12px 0',
                            flexShrink: 0,
                            fontSize: '16px',
                            fontWeight: '700',
                            color: '#1e293b'
                        }}>
                            💡 Interview Tips
                        </h4>
                        <div style={{
                            flex: 1,
                            minHeight: 0,
                            overflowY: 'auto'
                        }}>
                            <ul style={{
                                margin: 0,
                                padding: '0 0 0 20px',
                                fontSize: '14px',
                                color: '#6b7280',
                                lineHeight: '1.8'
                            }}>
                                <li>Speak clearly and at a normal pace</li>
                                <li>Wait for the AI to finish before responding</li>
                                <li>Be concise but thorough in your answers</li>
                                <li>Stay in a quiet environment</li>
                                <li>Answer honestly based on your experience</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }
                @media (max-width: 768px) {
                    .ai-header { padding: 14px 16px !important; gap: 12px; flex-wrap: wrap; }
                    .ai-header h1 { font-size: 18px !important; }
                    .ai-main { flex-direction: column-reverse !important; padding: 12px !important; gap: 12px !important; }
                    .ai-side { width: 100% !important; flex-direction: row !important; gap: 12px !important; }
                    .ai-side > div:last-child { display: none !important; }
                    .ai-side > div:first-child { flex: 1; }
                    .ai-transcript { padding: 16px !important; }
                    .ai-speaking-bar { padding: 8px 16px !important; }
                }
            `}</style>
        </div>
    );
}
