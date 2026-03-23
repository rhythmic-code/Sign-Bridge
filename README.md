# 🤟 SignBridge — Voice ↔ Sign Language Translator

A two-way communication web app that bridges the gap between voice and sign language. Translate speech to ASL fingerspelling or recognize ASL hand signs and convert them to voice — all in real-time, right in your browser.

![SignBridge Screenshot](https://img.shields.io/badge/Status-Live-brightgreen) ![License](https://img.shields.io/badge/License-MIT-blue)

---

## ✨ Features

### 🎤 Voice → Sign Language
- Real-time speech recognition using the **Web Speech API**
- Converts spoken words into **ASL fingerspelling** cards
- Each letter displayed with its corresponding hand sign emoji
- Staggered animation as cards appear

### 🤟 Sign Language → Voice
- Live webcam hand tracking via **MediaPipe Hands**
- Orientation-invariant gesture recognition using joint angles and distance ratios
- **15-frame majority voting** for stable, accurate detection
- Recognized letters accumulate into words
- **Text-to-Speech** output to speak the recognized text aloud
- Confidence indicator bar for real-time detection feedback

### 🎨 Design
- Professional dark theme with glassmorphism UI
- Clean SVG iconography throughout
- Smooth animations and transitions
- Fully responsive layout

---

## 🚀 Getting Started

### Prerequisites
- A modern browser (Chrome or Edge recommended for Speech API support)
- Internet connection (for MediaPipe CDN and Google Fonts)

### Run Locally

```bash
# Clone the repository
git clone https://github.com/rhythmic-code/Speech_to_sign.git
cd Speech_to_sign

# Serve locally (requires Node.js)
npx serve . -l 3000
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> **Note:** Speech Recognition requires a secure context (HTTPS or localhost).

---

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| Speech Recognition | Web Speech API (`webkitSpeechRecognition`) |
| Text-to-Speech | Web Speech API (`SpeechSynthesis`) |
| Hand Tracking | [MediaPipe Hands](https://google.github.io/mediapipe/solutions/hands.html) |
| Webcam Access | `getUserMedia` API |
| Styling | Vanilla CSS with custom properties |
| Fonts | [Inter](https://fonts.google.com/specimen/Inter) (Google Fonts) |

---

## 📂 Project Structure

```
Speech_to_sign/
├── index.html      # Main HTML structure
├── styles.css      # Dark theme, glassmorphism, animations
├── app.js          # Application logic, gesture recognition
└── README.md       # This file
```

---

## 🔤 Supported ASL Signs

The gesture recognition engine reliably detects these signs:

**A** · **B** · **C** · **D** · **F** · **I** · **K** · **L** · **O** · **S** · **U** · **V** · **W** · **Y**

All 26 letters are shown in the reference grid with their emoji representations.

---

## ⚙️ How Gesture Recognition Works

1. **MediaPipe Hands** detects 21 hand landmarks from the webcam feed
2. For each finger, the engine calculates:
   - **Distance-to-wrist ratios** (orientation-invariant)
   - **Joint angles** at PIP and DIP joints via vector math
   - **Inter-finger distances** normalized by hand size
3. A rule-based classifier maps finger states to ASL letters
4. **Temporal smoothing** via 15-frame majority voting ensures stability — a letter is confirmed only when 10+ frames agree

---

## 📄 License

This project is open source under the [MIT License](LICENSE).

---

## 🙌 Acknowledgments

- [MediaPipe](https://mediapipe.dev/) by Google for hand tracking
- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API) for speech recognition and synthesis
- [Inter Font](https://rsms.me/inter/) by Rasmus Andersson
