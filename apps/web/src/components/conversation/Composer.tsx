import React, { useState, useRef, useEffect, useCallback, type KeyboardEvent } from 'react';
import { ArrowUp, Square, Mic, MicOff, Globe } from 'lucide-react';
import { ModelSelector } from '../models/ModelSelector';

interface ComposerProps {
  onSend: (text: string) => void;
  isStreaming?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  placeholder?: string;
  initialValue?: string;
  onValueChange?: (v: string) => void;
  webSearchEnabled?: boolean;
  onWebSearchToggle?: () => void;
}

interface ISpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: { length: number; [i: number]: { isFinal: boolean; [0]: { transcript: string } } } }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}
declare global {
  interface Window {
    SpeechRecognition: new () => ISpeechRecognition;
    webkitSpeechRecognition: new () => ISpeechRecognition;
    AudioContext: typeof AudioContext;
    webkitAudioContext: typeof AudioContext;
  }
}

export const Composer: React.FC<ComposerProps> = ({
  onSend,
  isStreaming,
  onStop,
  disabled,
  placeholder = 'What would you like to work on?',
  initialValue,
  onValueChange,
  webSearchEnabled,
  onWebSearchToggle,
}) => {
  const [value, setValue] = useState(initialValue ?? '');
  const [listening, setListening] = useState(false);
  const [sttSupported] = useState(() =>
    typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  // Tracks whether user WANTS to be listening (vs. recognition auto-pausing on silence)
  const listeningRef = useRef(false);
  // Value captured when recognition started — avoids stale closure in onresult
  const baseValueRef = useRef('');
  // Always-current onSend ref so startRecognition can call it without stale closure
  const onSendRef = useRef(onSend);
  useEffect(() => { onSendRef.current = onSend; }, [onSend]);
  // Silence auto-stop timer
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (initialValue !== undefined) setValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(Math.max(ta.scrollHeight, 44), 176) + 'px';
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    onValueChange?.(e.target.value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && isStreaming) { onStop?.(); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleSend = () => {
    const text = value.trim();
    if (!text || isStreaming || disabled) return;
    setValue('');
    onValueChange?.('');
    onSend(text);
  };

  const playClickSound = useCallback((turnOn: boolean) => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      if (turnOn) {
        osc.frequency.setValueAtTime(480, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(860, ctx.currentTime + 0.09);
        gain.gain.setValueAtTime(0.16, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.22);
      } else {
        osc.frequency.setValueAtTime(860, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(360, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.14, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
      }
    } catch { /* ignore */ }
  }, []);

  const stopVoiceAnalysis = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    audioCtxRef.current?.close().catch(() => {});
    analyserRef.current = null;
    mediaStreamRef.current = null;
    audioCtxRef.current = null;
    if (glowRef.current) {
      glowRef.current.style.opacity = '';
      glowRef.current.style.transform = '';
    }
  }, []);

  const startVoiceAnalysis = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      mediaStreamRef.current = stream;
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const avg = data.reduce((s, v) => s + v, 0) / data.length;
        const level = Math.min(avg / 48, 1); // 0–1

        if (glowRef.current) {
          const opacity = 0.3 + level * 0.7;
          const scaleY  = 1 + level * 0.65;
          const scaleX  = 1 + level * 0.07;
          glowRef.current.style.opacity   = String(opacity.toFixed(3));
          glowRef.current.style.transform = `scaleX(${scaleX.toFixed(3)}) scaleY(${scaleY.toFixed(3)})`;
        }
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // getUserMedia denied — speech recognition still works
    }
  }, []);

  const startRecognition = useCallback(() => {
    const SR = (window.SpeechRecognition || window.webkitSpeechRecognition) as new () => ISpeechRecognition;
    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    let finalTranscript = '';

    const SILENCE_MS = 2500;

    const resetSilenceTimer = () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        // Silence threshold reached — stop and auto-send
        listeningRef.current = false;
        recognition.stop();
      }, SILENCE_MS);
    };

    // Start silence timer immediately (auto-cancels if user never speaks)
    resetSilenceTimer();

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += t + ' ';
        else interim = t;
      }
      // Reset silence timer on every new speech result
      resetSilenceTimer();
      // baseValueRef avoids stale closure — always appends to value at recognition start
      const newVal = baseValueRef.current + finalTranscript + interim;
      setValue(newVal);
      onValueChange?.(newVal);
    };

    recognition.onerror = (e) => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      // 'no-speech' is benign — restart; anything else stop
      const errName = e?.error;
      if (errName === 'no-speech' && listeningRef.current) {
        recognition.stop(); // triggers onend which will restart
        return;
      }
      listeningRef.current = false;
      stopVoiceAnalysis();
      setListening(false);
    };

    recognition.onend = () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (listeningRef.current) {
        // Auto-paused (browser silence timeout) — restart seamlessly
        try {
          baseValueRef.current = finalTranscript
            ? baseValueRef.current + finalTranscript
            : baseValueRef.current;
          finalTranscript = '';
          recognition.start();
          resetSilenceTimer();
        } catch {
          setTimeout(() => {
            if (listeningRef.current) startRecognition();
          }, 200);
        }
        return;
      }
      // Stopped (manual or silence) — leave text in box for user to review
      stopVoiceAnalysis();
      setListening(false);
      setValue(v => { const trimmed = v.trimEnd(); onValueChange?.(trimmed); return trimmed; });
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [onValueChange, stopVoiceAnalysis]);

  const toggleListening = useCallback(() => {
    if (!sttSupported) return;

    if (listeningRef.current) {
      listeningRef.current = false;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      playClickSound(false);
      recognitionRef.current?.stop(); // triggers onend → manual-stop branch
      stopVoiceAnalysis();
      setListening(false);
      return;
    }

    listeningRef.current = true;
    baseValueRef.current = value; // snapshot current text
    playClickSound(true);
    startVoiceAnalysis();
    startRecognition();
    setListening(true);
  }, [sttSupported, value, playClickSound, startVoiceAnalysis, stopVoiceAnalysis, startRecognition]);

  useEffect(() => () => {
    listeningRef.current = false;
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    recognitionRef.current?.stop();
    stopVoiceAnalysis();
  }, [stopVoiceAnalysis]);

  const hasText = value.trim().length > 0;

  return (
    <div style={{ padding: '12px 16px 16px', background: 'var(--bg-primary)', borderTop: '1px solid var(--border-light)' }}>
      <div style={{ maxWidth: 'var(--chat-max)', margin: '0 auto' }}>
        <div style={{
          position: 'relative',
          background: 'var(--bg-secondary)',
          border: listening ? '1px solid rgba(10,132,255,0.35)' : '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          boxShadow: listening
            ? '0 0 0 3px rgba(10,132,255,0.08), 0 4px 24px rgba(10,132,255,0.14)'
            : 'var(--shadow-sm)',
          transition: 'box-shadow 0.3s ease, border-color 0.3s ease',
        }}>
          {/* Voice-reactive blue glow — driven by AudioAnalyser via glowRef */}
          {listening && (
            <div
              ref={glowRef}
              className="lyra-listen-glow"
              style={{ transformOrigin: '50% 100%' }}
            />
          )}
          {listening && <div className="lyra-listen-sweep" />}

          {/* Top bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px 4px', position: 'relative', zIndex: 1 }}>
            <ModelSelector />
            {listening && (
              <span style={{ fontSize: 11, fontWeight: 500, color: '#0a84ff', display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{
                  width: 6, height: 6, borderRadius: '50%', display: 'inline-block',
                  background: '#0a84ff',
                  animation: 'lyra-ring-pulse 1.5s ease-out infinite',
                }} />
                Listening
              </span>
            )}
          </div>

          {/* Textarea */}
          <div style={{ padding: '4px 12px 8px', position: 'relative', zIndex: 1 }}>
            <textarea
              ref={textareaRef}
              className="lyra-composer"
              value={value}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder={listening ? 'Speak now…' : placeholder}
              disabled={disabled}
              rows={2}
              style={{
                width: '100%', minHeight: 44, maxHeight: 176,
                fontSize: 14, lineHeight: 1.6,
                color: 'var(--text-primary)', background: 'transparent',
                border: 'none', outline: 'none', resize: 'none', overflowY: 'auto',
              }}
            />
          </div>

          {/* Bottom bar */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, padding: '0 12px 10px', position: 'relative', zIndex: 1 }}>
            {onWebSearchToggle && (
              <button
                onClick={onWebSearchToggle}
                title={webSearchEnabled ? 'Web search on — click to disable' : 'Enable web search'}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 500,
                  color: webSearchEnabled ? '#0a84ff' : 'var(--text-tertiary)',
                  background: webSearchEnabled ? 'rgba(10,132,255,0.1)' : 'var(--bg-tertiary)',
                  border: webSearchEnabled ? '1px solid rgba(10,132,255,0.35)' : '1px solid var(--border)',
                  cursor: 'pointer', transition: 'all 0.15s', flexShrink: 0,
                }}
              >
                <Globe size={12} />
                Web
              </button>
            )}

            {sttSupported && (
              <button
                onClick={toggleListening}
                title={listening ? 'Stop listening' : 'Speak your message'}
                style={{
                  width: 32, height: 32, borderRadius: '50%',
                  background: listening ? 'rgba(10,132,255,0.15)' : 'var(--bg-tertiary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', flexShrink: 0,
                  border: listening ? '1px solid rgba(10,132,255,0.5)' : '1px solid var(--border)',
                  boxShadow: listening ? '0 0 12px rgba(10,132,255,0.35)' : 'none',
                  transition: 'all 0.3s cubic-bezier(0.34,1.56,0.64,1)',
                  transform: listening ? 'scale(1.08)' : 'scale(1)',
                }}
              >
                {listening
                  ? <MicOff size={14} color="#0a84ff" />
                  : <Mic size={14} color="var(--text-tertiary)" />}
              </button>
            )}

            {isStreaming ? (
              <button onClick={onStop} style={{
                width: 32, height: 32, borderRadius: '50%',
                background: 'var(--error)', color: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', border: 'none', flexShrink: 0,
              }} title="Stop generation">
                <Square size={14} fill="white" />
              </button>
            ) : (
              <button onClick={handleSend} disabled={!hasText || disabled} style={{
                width: 32, height: 32, borderRadius: '50%',
                background: hasText ? 'var(--accent)' : 'var(--bg-tertiary)',
                color: hasText ? 'white' : 'var(--text-tertiary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: hasText ? 'pointer' : 'default', border: 'none', flexShrink: 0,
                transition: 'background 0.15s',
              }} title="Send (Enter)">
                <ArrowUp size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
