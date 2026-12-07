# Wortly

Wortly is a German-learning mobile app for Turkish speakers.

It combines vocabulary practice with interactive conversation scenarios so learners can build everyday German skills step by step.

## Highlights

- German vocabulary practice across A1–B2 learning content
- Interactive A1–B1 conversation scenarios with branching choices
- “Repeat my mistakes” review flow after a scenario
- Phrasebook for saving and revisiting useful expressions
- German listening and slow-playback controls
- Optional on-device German voice answers in selected scenarios
- Progress, streaks, reminders, and quiz practice
- Turkish explanations and translations throughout the learning flow

## Technology

- Expo SDK 58
- React Native
- TypeScript
- Expo Router
- Supabase
- Zustand
- Native iOS and Android speech-recognition module

## Getting started

Install dependencies:

```bash
npm install
```

Create a local environment file from `.env.example` and add the required Supabase values. Never commit secrets.

Start the development server:

```bash
npx expo start
```

Run the checks:

```bash
npm test
npm run typecheck
```

The on-device speech-answer feature requires a native development or release build; it is not included in Expo Go.

## Privacy and security

Authentication uses the PKCE flow. When on-device speech recognition is available, audio and transcripts remain in memory on the device and are not uploaded by the app.

## Status

Wortly is under active development. Content and learning flows are being expanded across levels and everyday situations.

## License

MIT


## Screenshots

A preview of the app in dark and light themes:

| Home dashboard | Topics and B2 vocabulary |
| --- | --- |
| ![Wortly home dashboard](./wortly-home-dark.png) | ![Wortly topics](./wortly-topics-light.png) |

These screenshots show the current learning dashboard and the level-based topics experience.
