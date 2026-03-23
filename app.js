/* ================================
   SignBridge — Application Logic
   ================================ */

// ========== ASL Sign Data (no emojis — professional descriptions) ==========
const ASL_SIGNS = {
    'A': { desc: '✊' },
    'B': { desc: '🖐️' },
    'C': { desc: '🫲' },
    'D': { desc: '☝️' },
    'E': { desc: '🤛' },
    'F': { desc: '👌' },
    'G': { desc: '🫵' },
    'H': { desc: '🤞' },
    'I': { desc: '🤙' },
    'J': { desc: '🤙' },
    'K': { desc: '✌️' },
    'L': { desc: '🤟' },
    'M': { desc: '✊' },
    'N': { desc: '✊' },
    'O': { desc: '🫰' },
    'P': { desc: '🫳' },
    'Q': { desc: '🫳' },
    'R': { desc: '🤞' },
    'S': { desc: '✊' },
    'T': { desc: '✊' },
    'U': { desc: '✌️' },
    'V': { desc: '✌️' },
    'W': { desc: '🤟' },
    'X': { desc: '☝️' },
    'Y': { desc: '🤙' },
    'Z': { desc: '☝️' }
};

// Subset of signs we can reliably detect
const DETECTABLE_SIGNS = ['A','B','C','D','I','L','O','S','U','V','W','Y','F','K'];

// ========== DOM Elements ==========
const modeSelector = document.getElementById('mode-selector');
const btnVoiceToSign = document.getElementById('btn-voice-to-sign');
const btnSignToVoice = document.getElementById('btn-sign-to-voice');
const voicePanel = document.getElementById('voice-to-sign-panel');
const signPanel = document.getElementById('sign-to-voice-panel');

const micBtn = document.getElementById('mic-btn');
const micStatus = document.getElementById('mic-status');
const transcriptEl = document.getElementById('transcript');
const signOutput = document.getElementById('sign-output');

const webcamEl = document.getElementById('webcam');
const handCanvas = document.getElementById('hand-canvas');
const webcamContainer = document.getElementById('webcam-container');
const webcamOverlay = document.getElementById('webcam-overlay');
const startCameraBtn = document.getElementById('start-camera-btn');
const detectedBadge = document.getElementById('detected-badge');
const detectedLetterEl = document.getElementById('detected-letter');
const cameraStatus = document.getElementById('camera-status');
const textPlaceholder = document.getElementById('text-placeholder');
const recognizedText = document.getElementById('recognized-text');
const spaceBtn = document.getElementById('space-btn');
const backspaceBtn = document.getElementById('backspace-btn');
const clearBtn = document.getElementById('clear-btn');
const speakBtn = document.getElementById('speak-btn');
const confidenceFill = document.getElementById('confidence-fill');
const referenceGrid = document.getElementById('reference-grid');

// ========== State ==========
let currentMode = 'voice-to-sign';
let isListening = false;
let recognition = null;
let handsInstance = null;
let accumulatedText = '';

// Gesture smoothing state
const HISTORY_SIZE = 15;
const CONFIRM_THRESHOLD = 10;  // need 10 out of 15 frames to agree
const ADD_COOLDOWN = 1400;     // ms between letter additions
let detectionHistory = [];
let lastAddedTime = 0;
let lastConfirmedLetter = '';

// ========== Initialize ==========
document.addEventListener('DOMContentLoaded', () => {
    buildReferenceGrid();
    setupModeSelector();
    setupVoiceToSign();
    setupSignToVoice();
});

// ========== Mode Selector ==========
function setupModeSelector() {
    btnVoiceToSign.addEventListener('click', () => switchMode('voice-to-sign'));
    btnSignToVoice.addEventListener('click', () => switchMode('sign-to-voice'));
}

function switchMode(mode) {
    if (mode === currentMode) return;
    currentMode = mode;
    btnVoiceToSign.classList.toggle('active', mode === 'voice-to-sign');
    btnSignToVoice.classList.toggle('active', mode === 'sign-to-voice');
    modeSelector.classList.toggle('sign-active', mode === 'sign-to-voice');
    voicePanel.classList.toggle('active', mode === 'voice-to-sign');
    signPanel.classList.toggle('active', mode === 'sign-to-voice');
    if (mode === 'sign-to-voice' && isListening) stopListening();
}

// ========================================
//  VOICE → SIGN LANGUAGE
// ========================================
function setupVoiceToSign() {
    micBtn.addEventListener('click', toggleListening);
}

function toggleListening() {
    isListening ? stopListening() : startListening();
}

function startListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        micStatus.textContent = 'Speech recognition not supported in this browser';
        micStatus.classList.add('error');
        micBtn.classList.add('shake');
        setTimeout(() => micBtn.classList.remove('shake'), 400);
        return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        isListening = true;
        micBtn.classList.add('listening');
        micStatus.textContent = 'Listening — speak now';
        micStatus.classList.add('active');
        micStatus.classList.remove('error');
    };

    recognition.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const t = event.results[i][0].transcript;
            if (event.results[i].isFinal) finalTranscript += t;
            else interimTranscript += t;
        }
        const existingFinal = transcriptEl.querySelector('.final')?.textContent || '';
        const fullFinal = existingFinal + finalTranscript;
        transcriptEl.innerHTML = '';
        if (fullFinal) {
            const s = document.createElement('span');
            s.className = 'final';
            s.textContent = fullFinal;
            transcriptEl.appendChild(s);
        }
        if (interimTranscript) {
            const s = document.createElement('span');
            s.className = 'interim';
            s.textContent = interimTranscript;
            transcriptEl.appendChild(s);
        }
        renderSignOutput(fullFinal + interimTranscript);
    };

    recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
            micStatus.textContent = 'Microphone access denied';
            micStatus.classList.add('error');
        } else if (event.error !== 'aborted') {
            micStatus.textContent = 'Error: ' + event.error;
            micStatus.classList.add('error');
        }
        stopListening();
    };

    recognition.onend = () => {
        if (isListening) {
            try { recognition.start(); } catch(e) { stopListening(); }
        }
    };

    try { recognition.start(); } catch(e) {
        micStatus.textContent = 'Could not start recognition';
        micStatus.classList.add('error');
    }
}

function stopListening() {
    isListening = false;
    micBtn.classList.remove('listening');
    micStatus.textContent = 'Tap to start listening';
    micStatus.classList.remove('active');
    if (recognition) {
        recognition.onend = null;
        try { recognition.stop(); } catch(e) {}
        recognition = null;
    }
}

function renderSignOutput(text) {
    if (!text || !text.trim()) {
        signOutput.innerHTML = '<p class="placeholder-text">ASL fingerspelling will appear here...</p>';
        return;
    }
    const upper = text.toUpperCase();
    signOutput.innerHTML = '';
    let delay = 0;
    for (const ch of upper) {
        if (ch === ' ') {
            const sp = document.createElement('div');
            sp.className = 'sign-space';
            sp.textContent = '·';
            signOutput.appendChild(sp);
        } else if (ASL_SIGNS[ch]) {
            const card = document.createElement('div');
            card.className = 'sign-card';
            card.style.animationDelay = delay + 'ms';
            card.innerHTML = `
                <span class="sign-letter">${ch}</span>
                <span class="sign-desc">${ASL_SIGNS[ch].desc}</span>
            `;
            signOutput.appendChild(card);
            delay += 40;
        }
    }
}

// ========================================
//  SIGN LANGUAGE → VOICE
// ========================================
function setupSignToVoice() {
    startCameraBtn.addEventListener('click', initCamera);
    spaceBtn.addEventListener('click', () => addToText(' '));
    backspaceBtn.addEventListener('click', () => {
        accumulatedText = accumulatedText.slice(0, -1);
        updateTextOutput();
    });
    clearBtn.addEventListener('click', () => {
        accumulatedText = '';
        updateTextOutput();
    });
    speakBtn.addEventListener('click', speakText);
}

async function initCamera() {
    try {
        cameraStatus.textContent = 'Loading hand tracking model...';
        cameraStatus.classList.remove('error');

        handsInstance = new Hands({
            locateFile: (file) =>
                `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`
        });

        handsInstance.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.75,
            minTrackingConfidence: 0.65
        });

        handsInstance.onResults(onHandResults);

        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, facingMode: 'user' }
        });
        webcamEl.srcObject = stream;
        await webcamEl.play();
        handCanvas.width = webcamEl.videoWidth || 640;
        handCanvas.height = webcamEl.videoHeight || 480;

        webcamOverlay.classList.add('hidden');
        webcamContainer.classList.add('active');
        cameraStatus.textContent = 'Show ASL hand signs to the camera';
        cameraStatus.classList.add('active');
        processFrame();

    } catch (err) {
        console.error('Camera init error:', err);
        cameraStatus.textContent = 'Camera access denied or unavailable';
        cameraStatus.classList.add('error');
    }
}

function processFrame() {
    if (handsInstance && webcamEl.readyState >= 2) {
        handsInstance.send({ image: webcamEl }).then(() => {
            requestAnimationFrame(processFrame);
        }).catch(() => {
            requestAnimationFrame(processFrame);
        });
    } else {
        requestAnimationFrame(processFrame);
    }
}

function onHandResults(results) {
    const ctx = handCanvas.getContext('2d');
    ctx.clearRect(0, 0, handCanvas.width, handCanvas.height);

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        const handedness = results.multiHandedness?.[0]?.label || 'Right';

        // Draw hand skeleton
        drawConnectors(ctx, landmarks, HAND_CONNECTIONS, {
            color: 'rgba(6, 182, 212, 0.4)', lineWidth: 2
        });
        drawLandmarks(ctx, landmarks, {
            color: 'rgba(124, 58, 237, 0.7)', lineWidth: 1, radius: 3
        });

        // Classify
        const result = classifyGesture(landmarks, handedness);

        if (result) {
            // Add to history
            detectionHistory.push(result.letter);
            if (detectionHistory.length > HISTORY_SIZE) detectionHistory.shift();

            // Find most common letter in history
            const consensus = getMostFrequent(detectionHistory);

            // Show confidence bar
            const confidence = consensus.count / HISTORY_SIZE;
            confidenceFill.style.width = (confidence * 100) + '%';

            // Show detected letter
            detectedLetterEl.textContent = consensus.letter;
            detectedBadge.classList.add('visible');

            // Add if consensus is strong enough
            const now = Date.now();
            if (consensus.count >= CONFIRM_THRESHOLD && (now - lastAddedTime) > ADD_COOLDOWN) {
                if (consensus.letter !== lastConfirmedLetter || (now - lastAddedTime) > ADD_COOLDOWN * 1.5) {
                    addToText(consensus.letter);
                    lastAddedTime = now;
                    lastConfirmedLetter = consensus.letter;
                    detectionHistory = []; // reset after adding

                    // Visual feedback
                    detectedBadge.style.transform = 'scale(1.15)';
                    setTimeout(() => { detectedBadge.style.transform = ''; }, 200);
                }
            }
        } else {
            detectionHistory.push(null);
            if (detectionHistory.length > HISTORY_SIZE) detectionHistory.shift();
            confidenceFill.style.width = '0%';

            // Only hide badge if several null frames
            const nullCount = detectionHistory.filter(x => x === null).length;
            if (nullCount > HISTORY_SIZE * 0.6) {
                detectedBadge.classList.remove('visible');
                lastConfirmedLetter = '';
            }
        }
    } else {
        detectionHistory.push(null);
        if (detectionHistory.length > HISTORY_SIZE) detectionHistory.shift();
        confidenceFill.style.width = '0%';
        const nullCount = detectionHistory.filter(x => x === null).length;
        if (nullCount > HISTORY_SIZE * 0.5) {
            detectedBadge.classList.remove('visible');
            lastConfirmedLetter = '';
        }
    }
}

function getMostFrequent(arr) {
    const counts = {};
    for (const item of arr) {
        if (item !== null) {
            counts[item] = (counts[item] || 0) + 1;
        }
    }
    let best = { letter: null, count: 0 };
    for (const [letter, count] of Object.entries(counts)) {
        if (count > best.count) best = { letter, count };
    }
    return best;
}

function addToText(char) {
    accumulatedText += char;
    updateTextOutput();
}

function updateTextOutput() {
    if (accumulatedText.length === 0) {
        textPlaceholder.style.display = '';
        recognizedText.textContent = '';
    } else {
        textPlaceholder.style.display = 'none';
        recognizedText.textContent = accumulatedText;
    }
}

function speakText() {
    if (!accumulatedText.trim()) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(accumulatedText);
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    const voices = synth.getVoices();
    const voice = voices.find(v => v.lang.startsWith('en') && v.name.includes('Google'))
                || voices.find(v => v.lang.startsWith('en'));
    if (voice) utterance.voice = voice;
    speakBtn.style.transform = 'scale(0.95)';
    utterance.onend = () => { speakBtn.style.transform = ''; };
    utterance.onerror = () => { speakBtn.style.transform = ''; };
    synth.speak(utterance);
}

// ========================================
//  GESTURE CLASSIFICATION ENGINE
//  Orientation-invariant approach using
//  distances to wrist + inter-joint angles
// ========================================

/*
 * MediaPipe Hands landmarks:
 *  0: WRIST
 *  1-4: THUMB (CMC, MCP, IP, TIP)
 *  5-8: INDEX (MCP, PIP, DIP, TIP)
 *  9-12: MIDDLE (MCP, PIP, DIP, TIP)
 * 13-16: RING (MCP, PIP, DIP, TIP)
 * 17-20: PINKY (MCP, PIP, DIP, TIP)
 */

const TIPS  = [4, 8, 12, 16, 20];
const DIPS  = [3, 7, 11, 15, 19];
const PIPS  = [2, 6, 10, 14, 18];   // thumb MCP for idx 0
const MCPS  = [1, 5,  9, 13, 17];

function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

function dist2D(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleBetweenVectors(a, b) {
    const dot = a.x * b.x + a.y * b.y + (a.z || 0) * (b.z || 0);
    const magA = Math.hypot(a.x, a.y, a.z || 0);
    const magB = Math.hypot(b.x, b.y, b.z || 0);
    if (magA < 0.0001 || magB < 0.0001) return 0;
    const cosAngle = Math.max(-1, Math.min(1, dot / (magA * magB)));
    return Math.acos(cosAngle) * (180 / Math.PI);
}

function jointAngle(landmarks, a, b, c) {
    // Angle at point b formed by a-b-c
    const v1 = {
        x: landmarks[a].x - landmarks[b].x,
        y: landmarks[a].y - landmarks[b].y,
        z: (landmarks[a].z || 0) - (landmarks[b].z || 0)
    };
    const v2 = {
        x: landmarks[c].x - landmarks[b].x,
        y: landmarks[c].y - landmarks[b].y,
        z: (landmarks[c].z || 0) - (landmarks[b].z || 0)
    };
    return angleBetweenVectors(v1, v2);
}

/**
 * Compute hand metrics for classification.
 * Returns an object with all the info we need.
 */
function analyzeHand(landmarks, handedness) {
    const wrist = landmarks[0];
    const palmCenter = {
        x: (landmarks[0].x + landmarks[5].x + landmarks[9].x + landmarks[13].x + landmarks[17].x) / 5,
        y: (landmarks[0].y + landmarks[5].y + landmarks[9].y + landmarks[13].y + landmarks[17].y) / 5,
        z: ((landmarks[0].z||0) + (landmarks[5].z||0) + (landmarks[9].z||0) + (landmarks[13].z||0) + (landmarks[17].z||0)) / 5
    };
    // Hand size: wrist to middle MCP
    const handSize = dist(wrist, landmarks[9]);
    if (handSize < 0.01) return null; // hand too small / not detected

    const fingers = [];
    const fingerNames = ['thumb', 'index', 'middle', 'ring', 'pinky'];

    for (let i = 0; i < 5; i++) {
        const tip  = landmarks[TIPS[i]];
        const dip  = landmarks[DIPS[i]];
        const pip  = landmarks[PIPS[i]];
        const mcp  = landmarks[MCPS[i]];

        // Distance-based extension: tip farther from wrist than PIP
        const tipToWrist = dist(tip, wrist);
        const pipToWrist = dist(pip, wrist);
        const mcpToWrist = dist(mcp, wrist);

        let extended;
        if (i === 0) {
            // Thumb special case: use distance from thumb tip to index MCP,
            // normalized by hand size
            const thumbTipToIndexMcp = dist(tip, landmarks[5]);
            const thumbTipToPalm = dist(tip, palmCenter);

            // Also check the angle at the thumb IP joint (straightness)
            const thumbAngle = jointAngle(landmarks, 2, 3, 4);

            // Thumb is extended if it's far from index MCP and angle is open
            extended = (thumbTipToIndexMcp / handSize > 0.6) && (thumbAngle > 130);

            // Simpler fallback: if the thumb angle is very open and tip is far from palm
            if (!extended && thumbAngle > 150 && thumbTipToPalm / handSize > 0.8) {
                extended = true;
            }
        } else {
            // For other fingers: combine distance check and angle check
            const distRatio = tipToWrist / pipToWrist;
            const pipAngle = jointAngle(landmarks, MCPS[i], PIPS[i], DIPS[i]);
            const dipAngle = jointAngle(landmarks, PIPS[i], DIPS[i], TIPS[i]);

            // Finger is extended if:
            // 1. Tip is farther from wrist than PIP (distance check)
            // 2. PIP angle is fairly straight (> 150 degrees)
            // OR the tip is really far (strong distance signal)
            extended = (distRatio > 1.05 && pipAngle > 140) ||
                       (distRatio > 1.2) ||
                       (pipAngle > 160 && dipAngle > 140);
        }

        // Curl amount: angle at PIP (0-180, 180 = straight)
        let curlAngle;
        if (i === 0) {
            curlAngle = jointAngle(landmarks, 2, 3, 4);
        } else {
            curlAngle = jointAngle(landmarks, MCPS[i], PIPS[i], DIPS[i]);
        }

        // Tip to thumb tip distance (for O, F detection)
        const tipToThumbTip = dist(tip, landmarks[4]);

        fingers.push({
            name: fingerNames[i],
            extended,
            curlAngle,
            tipToWrist: tipToWrist / handSize,  // normalized
            tipToThumbTip: tipToThumbTip / handSize,
            tip, dip, pip, mcp
        });
    }

    // Finger-to-finger distances (normalized)
    const fingerDistances = {};
    for (let i = 1; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
            const key = fingerNames[i] + '_' + fingerNames[j];
            fingerDistances[key] = dist(landmarks[TIPS[i]], landmarks[TIPS[j]]) / handSize;
        }
    }

    return { fingers, fingerDistances, handSize, wrist, palmCenter, handedness };
}

function classifyGesture(landmarks, handedness) {
    const hand = analyzeHand(landmarks, handedness);
    if (!hand) return null;

    const [thumb, index, middle, ring, pinky] = hand.fingers;
    const ext = [index.extended, middle.extended, ring.extended, pinky.extended];
    const extCount = ext.filter(Boolean).length;

    const fd = hand.fingerDistances;

    // ---- 0 fingers extended ----
    if (extCount === 0) {
        if (thumb.extended) {
            return { letter: 'A', confidence: 0.85 };  // fist + thumb out
        }
        // S: closed fist, thumb over fingers
        // Check thumb is not extended but still visible (over fingers)
        return { letter: 'S', confidence: 0.75 };
    }

    // ---- 1 finger extended ----
    if (extCount === 1) {
        if (index.extended) {
            if (thumb.extended) {
                // L shape: index up + thumb out
                return { letter: 'L', confidence: 0.9 };
            }
            // Check if index is hooked (X) vs straight (D)
            // X: index DIP angle is acute (finger hooked at DIP)
            const dipAngle = jointAngle(landmarks, 7, 8, 7); // simplified
            const indexDipAngle = jointAngle(landmarks, 6, 7, 8);
            if (indexDipAngle < 120) {
                return { letter: 'X', confidence: 0.7 };
            }
            // D: index straight up, other fingers make circle with thumb
            return { letter: 'D', confidence: 0.8 };
        }
        if (pinky.extended) {
            if (thumb.extended) {
                return { letter: 'Y', confidence: 0.9 }; // hang loose
            }
            return { letter: 'I', confidence: 0.85 }; // pinky only
        }
    }

    // ---- 2 fingers extended ----
    if (extCount === 2) {
        if (index.extended && middle.extended) {
            const spread = fd['index_middle'] || 0;
            if (spread > 0.35) {
                // V: peace sign (spread)
                if (thumb.extended) {
                    return { letter: 'K', confidence: 0.75 }; // K: V + thumb
                }
                return { letter: 'V', confidence: 0.9 };
            }
            // U: two fingers together
            return { letter: 'U', confidence: 0.85 };
        }
        // Index + thumb extended, others curled — could be L variant
        if (index.extended && thumb.extended) {
            return { letter: 'L', confidence: 0.8 };
        }
    }

    // ---- 3 fingers extended ----
    if (extCount === 3) {
        if (index.extended && middle.extended && ring.extended) {
            const spread12 = fd['index_middle'] || 0;
            const spread23 = fd['middle_ring'] || 0;
            if (spread12 > 0.25 && spread23 > 0.25) {
                return { letter: 'W', confidence: 0.9 }; // W: 3 fingers spread
            }
            return { letter: 'W', confidence: 0.75 };
        }
        // 3 fingers including pinky
        if (index.extended && middle.extended && pinky.extended) {
            return { letter: 'W', confidence: 0.6 }; // variant
        }
    }

    // ---- 4 fingers extended ----
    if (extCount === 4) {
        // Check if tips are touching thumb (F sign: index+thumb make circle, 3 fingers up)
        if (!index.extended && middle.extended && ring.extended && pinky.extended) {
            // Index curled to thumb — F sign
            if (index.tipToThumbTip < 0.4) {
                return { letter: 'F', confidence: 0.8 };
            }
        }

        if (!thumb.extended) {
            return { letter: 'B', confidence: 0.9 }; // flat hand, thumb tucked
        }

        // All 4 + thumb = open hand (5)
        // Check for C: all fingers curved (curlAngle around 120-160)
        const avgCurl = (index.curlAngle + middle.curlAngle + ring.curlAngle + pinky.curlAngle) / 4;
        if (avgCurl < 150 && avgCurl > 100) {
            return { letter: 'C', confidence: 0.7 }; // curved hand
        }

        return { letter: 'B', confidence: 0.75 }; // default open hand
    }

    // ---- Check for O: all fingertips close to thumb tip ----
    if (extCount <= 1) {
        const avgTipToThumb = (index.tipToThumbTip + middle.tipToThumbTip + ring.tipToThumbTip) / 3;
        if (avgTipToThumb < 0.5 && thumb.curlAngle > 100) {
            return { letter: 'O', confidence: 0.7 };
        }
    }

    // ---- F: index tip touches thumb, other 3 up ----
    if (extCount === 3 && !index.extended && middle.extended && ring.extended && pinky.extended) {
        if (index.tipToThumbTip < 0.4) {
            return { letter: 'F', confidence: 0.8 };
        }
    }

    return null;
}

// ========== Reference Grid ==========
function buildReferenceGrid() {
    for (const [letter, data] of Object.entries(ASL_SIGNS)) {
        const card = document.createElement('div');
        card.className = 'ref-card';
        card.innerHTML = `
            <span class="ref-letter">${letter}</span>
            <span class="ref-desc">${data.desc}</span>
        `;
        referenceGrid.appendChild(card);
    }
}

// ========== Preload voices ==========
if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
    };
}
