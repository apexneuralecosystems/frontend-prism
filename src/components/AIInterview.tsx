import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { Mic as IcMic, Lock as IcLock, CircleX as IcCircleX, CircleCheck as IcCircleCheck, Bot as IcBot, User as IcUser, Volume2 as IcSpeaker, VolumeX as IcVolumeX, Clock as IcClock, TriangleAlert as IcAlert, Camera as IcCamera, Check as IcCheck, PhoneOff as IcPhoneOff, MessageSquare as IcMessage } from 'lucide-react';

interface TranscriptMessage {
    timestamp: string;
    role: 'user' | 'assistant';
    text: string;
}

// Mic stays muted for the first 5 s of the AI's greeting while echo cancellation learns the speaker sound
const ECHO_GUARD_MS = 5000;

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
    const [saveProgress, setSaveProgress] = useState<{ done: number; total: number } | null>(null);
    const [saveFailed, setSaveFailed] = useState(false);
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
    const finishedByAIRef = useRef<boolean>(false);
    // Recording is uploaded in pieces DURING the interview so almost nothing is left at the end
    const sentCountRef = useRef<{ main: number; camera: number }>({ main: 0, camera: 0 });
    const pieceIndexRef = useRef<{ main: number; camera: number }>({ main: 0, camera: 0 });
    const uploadTimerRef = useRef<number | null>(null);
    const uploadQueueRef = useRef<Promise<void>>(Promise.resolve());
    // Backup copy of the transcript as this browser saw it (server keeps its own copy too)
    const transcriptRef = useRef<TranscriptMessage[]>([]);
    const bargeInTimerRef = useRef<number | null>(null);
    const echoGuardDoneRef = useRef(false);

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
        transcriptRef.current = transcript;
    }, [transcript]);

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
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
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
            let stream: MediaStream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: true });
            } catch (firstErr) {
                // camera can be briefly busy (e.g. right after the mic check) - wait and retry once
                console.warn('Calibration camera busy, retrying:', firstErr);
                await new Promise((r) => setTimeout(r, 800));
                stream = await navigator.mediaDevices.getUserMedia({ video: true });
            }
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
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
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

    /** Upload the chunks recorded since the last upload as the next piece (retries 3x). */
    const sendPiece = (kind: 'main' | 'camera', final: boolean) => {
        const chunks = kind === 'main' ? recordedChunksRef.current : cameraRecordedChunksRef.current;
        const from = sentCountRef.current[kind];
        const newChunks = chunks.slice(from);
        if (!newChunks.length && !final) return uploadQueueRef.current;
        sentCountRef.current[kind] = chunks.length;
        const index = pieceIndexRef.current[kind]++;
        const blob = new Blob(newChunks, { type: mediaRecorderMimeTypeRef.current || 'video/webm' });
        const sid = sessionIdRef.current || '';
        const job = async () => {
            for (let attempt = 0; attempt < 4; attempt++) {
                try {
                    const fd = new FormData();
                    fd.append('session_id', sid);
                    fd.append('kind', kind);
                    fd.append('index', String(index));
                    fd.append('final', final ? 'true' : 'false');
                    fd.append('file', blob, `${kind}_${index}.webm`);
                    const r = await fetch(`${API_BASE_URL}/api/ai-interview/recording-chunk`, { method: 'POST', body: fd });
                    if (r.ok) return;
                } catch (_e) { /* network blip: retry */ }
                await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
            }
            throw new Error(`upload failed (${kind} #${index})`);
        };
        // pieces go one after another so the server always gets them in order
        uploadQueueRef.current = uploadQueueRef.current.then(job, job);
        return uploadQueueRef.current;
    };

    const saveTranscriptBackup = (keepalive = false) => {
        const sid = sessionIdRef.current;
        if (!sid) return Promise.resolve();
        const lines = transcriptRef.current
            .filter((m: any) => !m.streaming && (m.text || '').trim())
            .map((m) => ({ role: m.role, text: m.text, timestamp: m.timestamp }));
        if (!lines.length) return Promise.resolve();
        return fetch(`${API_BASE_URL}/api/ai-interview/client-transcript`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sid, lines }),
            keepalive,
        }).then(() => undefined).catch(() => undefined);
    };

    const startRecordersOnce = () => {
        if (recordingStartedRef.current) return;
        recordingStartedRef.current = true;
        if (uploadTimerRef.current === null) {
            uploadTimerRef.current = window.setInterval(() => {
                saveTranscriptBackup();
                sendPiece('main', false).catch(() => {});
                if (cameraRecorderRef.current) sendPiece('camera', false).catch(() => {});
            }, 15000);
        }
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
                // Echo guard: at the start of a call the browser's echo cancellation is still learning the
                // speaker sound, so the AI's own voice can leak into the mic and look like the candidate
                // talking. Keep the mic muted for the first seconds of the AI's greeting.
                if (!echoGuardDoneRef.current) {
                    echoGuardDoneRef.current = true;
                    const tracks = micStreamRef.current?.getAudioTracks() || [];
                    tracks.forEach((t) => { t.enabled = false; });
                    window.setTimeout(() => { tracks.forEach((t) => { t.enabled = true; }); }, ECHO_GUARD_MS);
                }
                break;
            case 'conversation.item.input_audio_transcription.delta': {
                // candidate's words appear live while they speak
                const delta = ev.delta || '';
                if (!delta) break;
                setTranscript((prev) => {
                    const i = prev.findIndex((m: any) => m.role === 'user' && m.itemId === ev.item_id);
                    if (i >= 0) {
                        const next = [...prev];
                        next[i] = { ...next[i], text: next[i].text + delta };
                        return next;
                    }
                    return [...prev, { timestamp: new Date().toISOString(), role: 'user', text: delta, itemId: ev.item_id } as any];
                });
                break;
            }
            case 'conversation.item.input_audio_transcription.completed': {
                const text = (ev.transcript || '').trim();
                setTranscript((prev) => {
                    const i = prev.findIndex((m: any) => m.role === 'user' && m.itemId === ev.item_id);
                    if (i >= 0) {
                        const next = [...prev];
                        next[i] = { timestamp: next[i].timestamp, role: 'user', text: text || next[i].text };
                        return next;
                    }
                    return text ? [...prev, { timestamp: new Date().toISOString(), role: 'user', text }] : prev;
                });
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
                if (/interview is now complete/i.test(full)) {
                    setInterviewFinishedByAI(true);
                    finishedByAIRef.current = true;
                    // fallback if the "audio finished" event never comes
                    window.setTimeout(() => endInterviewRef.current(), 15000);
                }
                break;
            }
            case 'output_audio_buffer.stopped':
            case 'output_audio_buffer.cleared':
                aiSpeakingRef.current = false;
                setAiSpeaking(false);
                if (finishedByAIRef.current) {
                    // closing sentence finished playing -> end and save automatically (no open call wasting credits)
                    window.setTimeout(() => endInterviewRef.current(), 3000);
                }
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

    const stopRecorder = (rec: MediaRecorder | null) =>
        new Promise<void>((resolve) => {
            if (!rec || rec.state === 'inactive') return resolve();
            rec.addEventListener('stop', () => resolve(), { once: true });
            try { rec.stop(); } catch (_e) { resolve(); }
            window.setTimeout(resolve, 3000);
        });

    const endInterview = async () => {
        if (intentionalEndRef.current) return;
        intentionalEndRef.current = true;
        setStatus('ending');
        if (uploadTimerRef.current !== null) {
            window.clearInterval(uploadTimerRef.current);
            uploadTimerRef.current = null;
        }
        // 1. End the AI call first (stops credits being used)
        closePeer();
        if (remoteAudioRef.current) {
            remoteAudioRef.current.pause();
            remoteAudioRef.current.srcObject = null;
        }
        // 2. Finish both recordings (wait for their last data)
        await Promise.all([stopRecorder(mediaRecorderRef.current), stopRecorder(cameraRecorderRef.current)]);
        setIsRecording(false);
        [micStreamRef, screenStreamRef, cameraStreamRef].forEach((ref) => {
            ref.current?.getTracks().forEach((t) => t.stop());
            ref.current = null;
        });
        // 3. Save the transcript backup, then mark the interview complete (scoring runs on the server)
        await saveTranscriptBackup(true);
        try {
            await fetch(`${API_BASE_URL}/api/ai-interview/complete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ session_id: sessionIdRef.current || sessionId }),
                keepalive: true,
            });
        } catch (err) {
            console.warn('complete call failed (server will still finish the interview):', err);
        }
        // 4. Upload what is left of the recordings (most of it is already uploaded during the interview)
        const kinds: ('main' | 'camera')[] = cameraRecorderRef.current ? ['main', 'camera'] : ['main'];
        setSaveProgress({ done: 0, total: kinds.length });
        let failed = false;
        for (const k of kinds) {
            try {
                await sendPiece(k, true);
            } catch (e) {
                console.error('Recording upload failed:', e);
                failed = true;
            }
            setSaveProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
        }
        setSaveFailed(failed);
        setStatus('complete');
    };

    endInterviewRef.current = endInterview;

    // Warn before closing the tab while the interview is running or still saving
    useEffect(() => {
        const busy = status === 'active' || status === 'reconnecting' || status === 'ending';
        if (!busy) return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = 'Your interview is still being saved. Please keep this tab open.';
            return e.returnValue;
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [status]);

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

    // ---------------------------------------------------------------- presentation helpers
    const pageStyle: React.CSSProperties = {
        minHeight: '100vh',
        background: 'var(--bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
    };
    const cardStyle: React.CSSProperties = {
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 14,
        padding: '32px',
        maxWidth: 480,
        width: '100%',
        boxShadow: 'var(--shadow-sm)',
    };
    const iconTile = (bg: string, border: string): React.CSSProperties => ({
        width: 44,
        height: 44,
        borderRadius: 10,
        background: bg,
        border: `1px solid ${border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    });
    const titleStyle: React.CSSProperties = { color: 'var(--text)', margin: '0 0 8px', fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.3 };
    const bodyStyle: React.CSSProperties = { color: 'var(--text-muted)', margin: 0, fontSize: 15, lineHeight: 1.6 };
    const primaryBtn = (enabled: boolean): React.CSSProperties => ({
        width: '100%',
        height: 44,
        padding: '0 20px',
        borderRadius: 10,
        border: '1px solid transparent',
        background: enabled ? 'var(--primary)' : 'var(--surface-4)',
        color: enabled ? 'var(--primary-contrast)' : 'var(--text-subtle)',
        fontSize: 15,
        fontWeight: 600,
        cursor: enabled ? 'pointer' : 'not-allowed',
    });
    const secondaryBtn = (enabled: boolean): React.CSSProperties => ({
        height: 40,
        padding: '0 16px',
        borderRadius: 10,
        border: '1px solid var(--border-strong)',
        background: 'var(--surface)',
        color: enabled ? 'var(--text)' : 'var(--text-subtle)',
        fontSize: 14,
        fontWeight: 600,
        cursor: enabled ? 'pointer' : 'not-allowed',
    });
    const Spinner = ({ size = 40 }: { size?: number }) => (
        <div aria-hidden="true" style={{ width: size, height: size, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'aispin 0.9s linear infinite' }} />
    );
    const keyframes = (
        <style>{`
            @keyframes aispin { to { transform: rotate(360deg); } }
            @keyframes aibar { 0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); } }
            @keyframes airec { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
            @media (max-width: 480px) {
                .ai-card { padding: 24px 20px !important; }
            }
            @media (prefers-reduced-motion: reduce) {
                .ai-bars span { animation: none !important; transform: scaleY(0.7) !important; }
            }
        `}</style>
    );

    // Start screen: user must tap to allow mic (required on real mobile)
    if (status === 'ready') {
        const canStart = consentGiven && micCheck !== 'checking';
        return (
            <div style={pageStyle}>
                <div className="ai-card" style={cardStyle}>
                    <div style={iconTile('var(--surface-3)', 'var(--border)')}><IcMic style={{ width: 20, height: 20, color: 'var(--text)' }} /></div>
                    <h2 style={titleStyle}>AI Interview</h2>
                    <p style={bodyStyle}>
                        When you tap Start, we'll check your microphone for 3 seconds, then take 4 calibration photos for face and eye tracking.
                    </p>

                    <div data-testid="noise-notice" role="note" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 20, padding: '12px 14px', borderRadius: 10, background: 'var(--warning-soft)', border: '1px solid var(--warning-border)', fontSize: 14, lineHeight: 1.55, color: 'var(--text-2)' }}>
                        <IcVolumeX style={{ width: 18, height: 18, color: 'var(--warning-text)', flexShrink: 0, marginTop: 2 }} />
                        <span>
                            <strong style={{ color: 'var(--warning-text)', fontWeight: 700 }}>Please switch off fans, AC and anything noisy before you start.</strong>{' '}
                            The microphone is very sensitive: background sounds can be heard as you talking and interrupt the interviewer.
                            A quiet room gives you a clear, smooth interview.
                        </span>
                    </div>

                    <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', marginBottom: 12 }}>For the best interview:</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {[
                                { Icon: IcSpeaker, text: 'Use your laptop or phone speaker - no headphones or earphones needed' },
                                { Icon: IcVolumeX, text: 'Sit in a quiet room - switch off fans and AC, no TV, music or people talking' },
                                { Icon: IcClock, text: 'Take your time - the interviewer waits until you finish' },
                            ].map(({ Icon, text }) => (
                                <div key={text} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>
                                    <Icon style={{ width: 16, height: 16, color: 'var(--accent-text)', flexShrink: 0, marginTop: 2 }} />
                                    <span>{text}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {micCheck === 'checking' && (
                        <div role="status" style={{ display: 'flex', gap: 12, alignItems: 'center', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', marginTop: 20, fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>
                            <Spinner size={18} />
                            <span>Checking your microphone… please stay silent for 3 seconds.</span>
                        </div>
                    )}
                    {micCheck === 'noisy' && (
                        <div role="alert" style={{ background: 'var(--warning-soft)', border: '1px solid var(--warning-border)', borderRadius: 10, padding: '14px 16px', marginTop: 20, fontSize: 14, color: 'var(--text-2)', lineHeight: 1.55 }}>
                            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                                <IcAlert style={{ width: 18, height: 18, color: 'var(--warning-text)', flexShrink: 0, marginTop: 1 }} />
                                <div>
                                    <strong style={{ color: 'var(--warning-text)', fontWeight: 600 }}>It's quite noisy around you</strong>{noiseDb !== null ? ` (${noiseDb} dB)` : ''}. Background sound can confuse the AI interviewer.
                                    Please switch off fans or AC or move to a quieter place, then check again.
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap', paddingLeft: 28 }}>
                                <button type="button" onClick={startWithMicCheck} style={{ height: 36, padding: '0 14px', borderRadius: 10, border: '1px solid transparent', background: 'var(--primary)', color: 'var(--primary-contrast)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Check again</button>
                                <button type="button" onClick={startCalibration} style={{ height: 36, padding: '0 14px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Continue anyway</button>
                            </div>
                        </div>
                    )}
                    {micCheck === 'denied' && (
                        <div role="alert" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 10, padding: '12px 14px', marginTop: 20, fontSize: 14, color: 'var(--danger-text)', lineHeight: 1.5 }}>
                            <IcCircleX style={{ width: 18, height: 18, flexShrink: 0, marginTop: 1 }} />
                            <span>We couldn't access your microphone. Please allow microphone access in your browser and try again.</span>
                        </div>
                    )}

                    <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', border: `1px solid ${consentGiven ? 'var(--accent-border)' : 'var(--border)'}`, background: consentGiven ? 'var(--accent-soft)' : 'var(--surface-2)', borderRadius: 10, padding: '14px 16px', margin: '20px 0', cursor: 'pointer' }}>
                        <input
                            type="checkbox"
                            checked={consentGiven}
                            onChange={(e) => setConsentGiven(e.target.checked)}
                            style={{ marginTop: 2, width: 18, height: 18, flexShrink: 0, cursor: 'pointer' }}
                            aria-label="I agree to be recorded"
                        />
                        <span style={{ color: 'var(--text-2)', fontSize: 14, lineHeight: 1.55 }}>
                            I understand this interview is conducted by an AI interviewer and that my <strong style={{ color: 'var(--text)', fontWeight: 600 }}>audio, camera, screen and transcript will be recorded</strong> and reviewed by the hiring team for this job only.
                        </span>
                    </label>
                    <button
                        type="button"
                        onClick={startWithMicCheck}
                        disabled={!consentGiven || micCheck === 'checking'}
                        style={primaryBtn(canStart)}
                    >
                        Start interview
                    </button>
                </div>
                {keyframes}
            </div>
        );
    }

    if (status === 'calibration') {
        const startDisabled = calibrationImages.length < 4 || status === 'initializing' || status === 'connecting';
        return (
            <div style={pageStyle}>
                <div className="ai-card" style={{ ...cardStyle, maxWidth: 560 }}>
                    <h2 style={titleStyle}>Calibration</h2>
                    <p style={{ ...bodyStyle, fontSize: 14 }}>
                        These photos will be used to calibrate face and eye tracking when your interview is reviewed.
                    </p>

                    <div style={{ display: 'flex', gap: 6, margin: '20px 0 10px' }} aria-hidden="true">
                        {[0, 1, 2, 3].map((i) => (
                            <div key={i} style={{ flex: 1, height: 4, borderRadius: 999, background: i < calibrationImages.length ? 'var(--accent)' : i === calibrationStep ? 'var(--border-strong)' : 'var(--surface-4)' }} />
                        ))}
                    </div>
                    <p style={{ color: 'var(--text)', margin: '0 0 14px', fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>
                        Step {calibrationStep + 1} of 4: {calibrationLabels[calibrationStep]}
                    </p>

                    <div style={{
                        position: 'relative',
                        borderRadius: 12,
                        overflow: 'hidden',
                        background: '#0d0f12',
                        border: '1px solid var(--border)',
                        width: '100%',
                        aspectRatio: '4/3',
                        marginBottom: 16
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
                                transform: 'scaleX(-1)',
                                display: 'block'
                            }}
                        />
                        <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', width: '38%', height: '64%', transform: 'translate(-50%, -50%)', border: '2px dashed rgba(255,255,255,0.55)', borderRadius: '50%', pointerEvents: 'none' }} />
                    </div>

                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 20 }}>
                        <button
                            type="button"
                            onClick={captureCalibrationImage}
                            disabled={calibrationImages.length >= 4}
                            style={{
                                height: 40,
                                padding: '0 18px',
                                borderRadius: 10,
                                border: '1px solid transparent',
                                background: calibrationImages.length >= 4 ? 'var(--surface-4)' : 'var(--primary)',
                                color: calibrationImages.length >= 4 ? 'var(--text-subtle)' : 'var(--primary-contrast)',
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: calibrationImages.length >= 4 ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 8
                            }}
                        >
                            <IcCamera style={{ width: 16, height: 16 }} />
                            Capture
                        </button>
                        <button
                            type="button"
                            onClick={retakeCalibration}
                            disabled={calibrationImages.length === 0}
                            style={secondaryBtn(calibrationImages.length > 0)}
                        >
                            Retake
                        </button>
                        {calibrationImages.length > 0 && (
                            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '0 0 0 auto', fontVariantNumeric: 'tabular-nums' }}>
                                Captured: {calibrationImages.length} of 4
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={proceedToInterview}
                        disabled={startDisabled}
                        style={{ ...primaryBtn(!startDisabled), background: startDisabled ? 'var(--surface-4)' : 'var(--cta)', color: startDisabled ? 'var(--text-subtle)' : '#ffffff' }}
                    >
                        Start Interview
                    </button>
                </div>
                {keyframes}
            </div>
        );
    }

    if (status === 'error') {
        const already = error?.includes('already completed');
        return (
            <div style={pageStyle}>
                <div className="ai-card" style={cardStyle}>
                    <div style={iconTile('var(--danger-soft)', 'var(--danger-border)')}>
                        {already ? <IcLock style={{ width: 20, height: 20, color: 'var(--danger-text)' }} /> : <IcCircleX style={{ width: 20, height: 20, color: 'var(--danger-text)' }} />}
                    </div>
                    <h2 style={titleStyle}>
                        {already ? 'Interview Already Completed' : 'Interview Error'}
                    </h2>
                    <p style={{ ...bodyStyle, marginBottom: 24 }}>
                        {error || 'An unexpected error occurred'}
                    </p>
                    <button onClick={() => navigate('/')} style={secondaryBtn(true)}>
                        Return to Home
                    </button>
                </div>
                {keyframes}
            </div>
        );
    }

    if (status === 'ending') {
        const pct = saveProgress && saveProgress.total > 0 ? Math.round((saveProgress.done / saveProgress.total) * 100) : null;
        return (
            <div style={pageStyle}>
                <div role="status" className="ai-card" style={cardStyle}>
                    <div style={{ marginBottom: 20 }}><Spinner size={36} /></div>
                    <h2 style={titleStyle}>Saving your interview…</h2>
                    <p style={bodyStyle}>
                        Please <strong style={{ color: 'var(--text)', fontWeight: 600 }}>keep this tab open</strong>. This usually takes less than a minute (up to 2-3 minutes on a slow connection).
                    </p>
                    {saveProgress && (
                        <div style={{ marginTop: 20 }}>
                            <div style={{ height: 6, borderRadius: 999, background: 'var(--surface-4)', overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${pct ?? 0}%`, background: 'var(--accent)', borderRadius: 999, transition: 'width 300ms ease' }} />
                            </div>
                            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '8px 0 0', fontVariantNumeric: 'tabular-nums' }}>
                                Uploading recordings: {saveProgress.done} of {saveProgress.total}
                            </p>
                        </div>
                    )}
                </div>
                {keyframes}
            </div>
        );
    }

    if (status === 'complete') {
        return (
            <div style={pageStyle}>
                <div className="ai-card" style={cardStyle}>
                    <div style={iconTile('var(--success-soft)', 'var(--success-border)')}><IcCircleCheck style={{ width: 22, height: 22, color: 'var(--success-text)' }} /></div>
                    <h2 style={titleStyle}>
                        Interview Complete!
                    </h2>
                    <p style={bodyStyle}>
                        Thank you for completing the AI interview. Your responses have been recorded and will be reviewed by the hiring team.
                    </p>
                    {saveFailed ? (
                        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: 'var(--warning-soft)', border: '1px solid var(--warning-border)', borderRadius: 10, padding: '12px 14px', marginTop: 20, fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>
                            <IcAlert style={{ width: 16, height: 16, color: 'var(--warning-text)', flexShrink: 0, marginTop: 2 }} />
                            <p style={{ margin: 0 }}>
                                Your answers are saved. Part of the video could not be uploaded on this connection; the hiring team has the rest.
                            </p>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', marginTop: 20, fontSize: 14, color: 'var(--text-2)' }}>
                            <IcCheck style={{ width: 16, height: 16, color: 'var(--success-text)', flexShrink: 0 }} />
                            <p style={{ margin: 0 }}>
                                Everything is saved. You can close this tab now.
                            </p>
                        </div>
                    )}
                    <button onClick={() => navigate('/')} style={{ ...secondaryBtn(true), marginTop: 24 }}>
                        Return to Home
                    </button>
                </div>
                {keyframes}
            </div>
        );
    }

    // ---------------------------------------------------------------- live studio (always dark graphite)
    const S = {
        bg: '#0e1013',
        panel: '#15181c',
        panel2: '#1b1f24',
        border: 'rgba(255,255,255,0.08)',
        borderStrong: 'rgba(255,255,255,0.14)',
        text: '#eceef0',
        muted: '#9aa1ab',
        subtle: '#7c838d',
        accent: '#2bb3a3',
    };
    const live = status === 'active' || status === 'reconnecting';
    const speakingColor = aiSpeaking ? S.accent : candidateSpeaking ? '#e6e8eb' : 'rgba(255,255,255,0.28)';
    const animateBars = aiSpeaking || candidateSpeaking;

    return (
        <div style={{
            height: '100vh',
            minHeight: '100vh',
            maxHeight: '100vh',
            overflow: 'hidden',
            background: S.bg,
            color: S.text,
            display: 'flex',
            flexDirection: 'column'
        }}>
            {/* Top bar */}
            <div className="ai-header" style={{
                flexShrink: 0,
                minHeight: 60,
                background: S.bg,
                borderBottom: `1px solid ${S.border}`,
                padding: '10px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 16
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <div className="ai-header-icon" style={{
                        width: 32,
                        height: 32,
                        background: S.panel2,
                        border: `1px solid ${S.border}`,
                        borderRadius: 8,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                    }}>
                        <IcBot style={{ width: 16, height: 16, color: S.text }} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <h1 style={{ margin: 0, color: S.text, fontSize: 15, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            AI Interview{interviewInfo?.role ? ` — ${interviewInfo.role}` : ''}
                        </h1>
                        <p style={{ margin: '2px 0 0', color: S.muted, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                            {status === 'active' && isRecording && (
                                <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 999, background: '#ef4444', animation: 'airec 1.6s ease-in-out infinite' }} />
                            )}
                            {status === 'reconnecting' && (
                                <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 999, background: '#f59e0b' }} />
                            )}
                            {status === 'initializing' && 'Initializing...'}
                            {status === 'connecting' && 'Connecting...'}
                            {status === 'active' && isRecording && 'Recording'}
                            {status === 'reconnecting' && 'Connection lost — reconnecting...'}
                            {status === 'ending' && 'Ending interview...'}
                        </p>
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    {remainingSeconds !== null && live && (
                        <span className="ai-timer" style={{
                            height: 32,
                            padding: '0 12px',
                            borderRadius: 999,
                            border: `1px solid ${remainingSeconds <= 60 ? 'rgba(245,158,11,0.45)' : S.border}`,
                            background: S.panel,
                            color: remainingSeconds <= 60 ? '#fbbf24' : S.text,
                            fontSize: 13,
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap'
                        }}>
                            <IcClock style={{ width: 14, height: 14, color: S.muted }} />
                            {Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')} left
                        </span>
                    )}
                    {live && (
                        <button
                            onClick={endInterview}
                            style={{
                                height: 36,
                                padding: '0 14px',
                                background: '#dc2626',
                                color: '#ffffff',
                                border: '1px solid #dc2626',
                                borderRadius: 10,
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 8,
                                whiteSpace: 'nowrap'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = '#b91c1c';
                                e.currentTarget.style.transform = 'none';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = '#dc2626';
                                e.currentTarget.style.transform = 'none';
                            }}
                        >
                            <IcPhoneOff style={{ width: 15, height: 15 }} />
                            End Interview
                        </button>
                    )}
                </div>
            </div>

            {interviewFinishedByAI && status === 'active' && (
                <div style={{
                    flexShrink: 0,
                    background: 'rgba(34,197,94,0.1)',
                    borderBottom: '1px solid rgba(34,197,94,0.3)',
                    padding: '10px 24px',
                    textAlign: 'center',
                    fontSize: 14,
                    fontWeight: 500,
                    color: '#86efac'
                }}>
                    The interviewer has finished. Your interview is being submitted automatically…
                </div>
            )}

            {usedScreenShare && screenShareStopped && (status === 'connecting' || status === 'active') && (
                <div style={{
                    flexShrink: 0,
                    background: 'rgba(245,158,11,0.1)',
                    borderBottom: '1px solid rgba(245,158,11,0.3)',
                    padding: '10px 24px',
                    textAlign: 'center',
                    fontSize: 14,
                    fontWeight: 500,
                    color: '#fcd34d'
                }}>
                    You stopped screen sharing. Please keep sharing until you end the interview.
                </div>
            )}

            {/* Main: transcript + side panel (interviewer, camera, tips) */}
            <div className="ai-main" style={{
                flex: 1,
                minHeight: 0,
                display: 'flex',
                padding: '20px 24px 24px',
                gap: '20px',
                overflow: 'hidden',
                alignSelf: 'stretch'
            }}>
                {/* Transcript - the only scrollable area */}
                <div className="ai-transcript" style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 0,
                    background: S.panel,
                    border: `1px solid ${S.border}`,
                    borderRadius: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                }}>
                    <div style={{ flexShrink: 0, padding: '14px 20px', borderBottom: `1px solid ${S.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: S.text }}>
                            Interview Transcript
                        </h3>
                    </div>
                    <div className="ai-transcript-scroll" style={{
                        flex: 1,
                        minHeight: 0,
                        overflowY: 'auto',
                        padding: '20px',
                    }}>
                        <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
                            {transcript.length === 0 && (
                                <div style={{
                                    textAlign: 'center',
                                    color: S.muted,
                                    padding: '56px 16px',
                                    fontSize: 14,
                                    lineHeight: 1.6,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 14
                                }}>
                                    <div style={{ width: 40, height: 40, borderRadius: 999, border: `1px solid ${S.border}`, background: S.panel2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <IcMessage style={{ width: 18, height: 18, color: S.muted }} />
                                    </div>
                                    {status === 'active'
                                        ? 'The interview will begin shortly. Please speak clearly when prompted.'
                                        : 'Initializing interview...'}
                                </div>
                            )}
                            {transcript.map((msg, idx) => {
                                const isAI = msg.role === 'assistant';
                                return (
                                    <div key={idx} style={{
                                        display: 'flex',
                                        gap: 10,
                                        alignItems: 'flex-end',
                                        flexDirection: isAI ? 'row' : 'row-reverse',
                                    }}>
                                        <div className="ai-bubble-avatar" style={{
                                            width: 28,
                                            height: 28,
                                            borderRadius: 999,
                                            background: isAI ? 'rgba(43,179,163,0.16)' : S.panel2,
                                            border: `1px solid ${isAI ? 'rgba(43,179,163,0.35)' : S.border}`,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                            marginBottom: 2
                                        }}>
                                            {isAI ? <IcBot style={{ width: 14, height: 14, color: S.accent }} /> : <IcUser style={{ width: 14, height: 14, color: S.muted }} />}
                                        </div>
                                        <div className="ai-bubble" style={{ maxWidth: 'min(80%, 600px)', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: isAI ? 'flex-start' : 'flex-end' }}>
                                            <div style={{
                                                fontSize: 12,
                                                color: S.subtle,
                                                marginBottom: 5,
                                                display: 'flex',
                                                gap: 8,
                                                padding: '0 4px'
                                            }}>
                                                <span style={{ fontWeight: 600, color: S.muted }}>{isAI ? 'AI Interviewer' : 'You'}</span>
                                                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTime(msg.timestamp)}</span>
                                            </div>
                                            <div style={{
                                                fontSize: 15,
                                                color: S.text,
                                                lineHeight: 1.6,
                                                wordWrap: 'break-word',
                                                overflowWrap: 'anywhere',
                                                padding: '10px 14px',
                                                background: isAI ? S.panel2 : 'rgba(43,179,163,0.14)',
                                                border: `1px solid ${isAI ? S.border : 'rgba(43,179,163,0.3)'}`,
                                                borderRadius: isAI ? '14px 14px 14px 4px' : '14px 14px 4px 14px'
                                            }}>
                                                {msg.text}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            <div ref={transcriptEndRef} />
                        </div>
                    </div>
                </div>

                {/* Side panel */}
                <div className="ai-side" style={{
                    width: '320px',
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                    overflow: 'hidden'
                }}>
                    {/* Interviewer tile with the single live speaking indicator */}
                    <div className="ai-tile ai-interviewer" style={{
                        flex: '1 1 auto',
                        background: S.panel,
                        border: `1px solid ${aiSpeaking ? 'rgba(43,179,163,0.45)' : S.border}`,
                        borderRadius: 14,
                        padding: 16,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 12,
                        minHeight: 180,
                        transition: 'border-color 200ms ease'
                    }}>
                        <div className="ai-avatar" style={{
                            width: 64,
                            height: 64,
                            borderRadius: 999,
                            background: S.panel2,
                            border: `1px solid ${aiSpeaking ? 'rgba(43,179,163,0.6)' : S.borderStrong}`,
                            boxShadow: aiSpeaking ? '0 0 0 6px rgba(43,179,163,0.12)' : 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'box-shadow 200ms ease, border-color 200ms ease'
                        }}>
                            <IcBot style={{ width: 28, height: 28, color: aiSpeaking ? S.accent : S.text }} />
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: S.text }}>AI Interviewer</div>
                        {status === 'active' && (
                            <div className="ai-speaking-bar" style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                height: 32,
                                padding: '0 12px',
                                borderRadius: 999,
                                background: S.panel2,
                                border: `1px solid ${S.border}`,
                                fontSize: 13,
                                fontWeight: 500,
                                color: aiSpeaking ? S.accent : candidateSpeaking ? S.text : S.muted,
                                whiteSpace: 'nowrap',
                                maxWidth: '100%'
                            }}>
                                <span className="ai-bars" aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', gap: 2, height: 14 }}>
                                    {[0, 1, 2, 3].map((i) => (
                                        <span key={i} style={{
                                            width: 3,
                                            height: 14,
                                            borderRadius: 2,
                                            background: speakingColor,
                                            transform: animateBars ? undefined : 'scaleY(0.3)',
                                            animation: animateBars ? `aibar ${0.9 + i * 0.12}s ease-in-out ${i * 0.1}s infinite` : 'none'
                                        }} />
                                    ))}
                                </span>
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {aiSpeaking ? 'Interviewer is speaking...' : candidateSpeaking ? 'Listening to you...' : 'Your turn — speak when ready'}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Live camera self-view */}
                    {(status === 'connecting' || status === 'active') && cameraReady && cameraStreamRef.current && (
                        <div className="ai-tile ai-camera" style={{
                            flexShrink: 0,
                            position: 'relative',
                            background: '#0a0b0d',
                            border: `1px solid ${candidateSpeaking ? 'rgba(255,255,255,0.35)' : S.border}`,
                            borderRadius: 14,
                            overflow: 'hidden',
                            height: 200,
                            transition: 'border-color 200ms ease'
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
                                    transform: 'scaleX(-1)',
                                    display: 'block'
                                }}
                            />
                            <h4 style={{
                                position: 'absolute',
                                left: 10,
                                bottom: 10,
                                margin: 0,
                                padding: '3px 10px',
                                borderRadius: 999,
                                background: 'rgba(0,0,0,0.6)',
                                fontSize: 12,
                                fontWeight: 600,
                                color: '#ffffff'
                            }}>
                                You
                            </h4>
                        </div>
                    )}

                    {/* Interview tips */}
                    <div className="ai-tips" style={{
                        flexShrink: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        background: 'transparent',
                        border: `1px solid ${S.border}`,
                        borderRadius: 14,
                        padding: '16px 18px',
                        overflow: 'hidden'
                    }}>
                        <h4 style={{
                            margin: '0 0 10px 0',
                            flexShrink: 0,
                            fontSize: 13,
                            fontWeight: 600,
                            color: S.text
                        }}>
                            Interview Tips
                        </h4>
                        <div style={{
                            flex: 1,
                            minHeight: 0,
                            overflowY: 'auto'
                        }}>
                            <ul style={{
                                margin: 0,
                                padding: 0,
                                listStyle: 'none',
                                fontSize: 13,
                                color: S.muted,
                                lineHeight: 1.5,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 8
                            }}>
                                {['Speak clearly and at a normal pace', 'Wait for the AI to finish before responding', 'Be concise but thorough in your answers', 'Keep fans and AC off - stay in a quiet room', 'Answer honestly based on your experience'].map((tip) => (
                                    <li key={tip} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                                        <span aria-hidden="true" style={{ width: 4, height: 4, borderRadius: 999, background: S.subtle, marginTop: 8, flexShrink: 0 }} />
                                        <span>{tip}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>

            {keyframes}
            <style>{`
                .ai-transcript-scroll { scrollbar-color: rgba(255,255,255,0.18) transparent; }
                @media (max-width: 768px) {
                    .ai-header { padding: 8px 12px !important; gap: 8px !important; min-height: 56px !important; }
                    .ai-header h1 { font-size: 14px !important; }
                    .ai-header .ai-header-icon { display: none !important; }
                    .ai-header button { height: 34px !important; padding: 0 10px !important; font-size: 13px !important; }
                    .ai-header button svg { display: none; }
                    .ai-timer { height: 30px !important; padding: 0 8px !important; font-size: 12px !important; }
                    .ai-timer svg { display: none; }
                    .ai-main { flex-direction: column-reverse !important; padding: 12px !important; gap: 12px !important; }
                    .ai-side { width: 100% !important; flex-direction: row !important; gap: 12px !important; flex-shrink: 0 !important; }
                    .ai-side .ai-tips { display: none !important; }
                    .ai-side .ai-tile { flex: 1 1 0 !important; min-width: 0; height: 150px !important; min-height: 150px !important; }
                    .ai-interviewer { padding: 12px !important; gap: 8px !important; }
                    .ai-interviewer .ai-avatar { width: 48px !important; height: 48px !important; }
                    .ai-speaking-bar { padding: 5px 10px !important; height: auto !important; min-height: 28px; border-radius: 10px !important; font-size: 12px !important; white-space: normal !important; line-height: 1.3; }
                    .ai-transcript-scroll { padding: 14px !important; }
                    .ai-bubble-avatar { display: none !important; }
                    .ai-bubble { max-width: 88% !important; }
                }
                @media (max-width: 400px) {
                    .ai-speaking-bar { gap: 6px !important; }
                }
            `}</style>
        </div>
    );
}
