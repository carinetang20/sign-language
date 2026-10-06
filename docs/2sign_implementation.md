# 2Sign – Option 2
## Live Sign Language Detection Implementation Plan

**Architecture:**

Browser Camera → MediaPipe → Landmark Data → WebSocket → FastAPI/Python → ML Model → Prediction → WebSocket → Frontend

---

# 1. Project Overview

2Sign is a live sign-language detection web application.

The user opens the website, allows camera access, and performs sign language in front of the webcam.

The browser processes the camera using MediaPipe and extracts hand/body landmarks.

Instead of continuously sending raw video to the backend, 2Sign sends the extracted landmark coordinates to a Python backend through WebSocket.

The Python backend processes the landmark sequence using a trained machine-learning model and returns the predicted sign and confidence score to the frontend.

The frontend then:

1. Displays the detected sign.
2. Filters unstable predictions.
3. Builds a sentence.
4. Translates the sentence if required.
5. Converts the result to speech if required.

---

# 2. Final Architecture

```text
                    2Sign

                    User
                     │
                     ▼
              ┌───────────────┐
              │ Webcam /      │
              │ Camera        │
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │ React         │
              │ Frontend      │
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │ MediaPipe     │
              │ Hands /       │
              │ Holistic      │
              └───────┬───────┘
                      │
              Landmark Coordinates
                      │
                      ▼
              ┌───────────────┐
              │ WebSocket     │
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │ FastAPI       │
              │ Python        │
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │ ML Model      │
              │ LSTM / GRU /  │
              │ Transformer   │
              └───────┬───────┘
                      │
                Prediction
                + Confidence
                      │
                      ▼
              ┌───────────────┐
              │ WebSocket     │
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │ React         │
              │ Frontend      │
              └───────┬───────┘
                      │
          ┌───────────┼────────────┐
          ▼           ▼            ▼
      Sentence    Translation     TTS
       Builder