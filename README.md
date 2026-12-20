# FogGuard 🌫️

### A Fog-Aware Driving Companion for Indian Highways

FogGuard is a fog-aware driving companion designed to help drivers make more informed decisions during low-visibility winter journeys.

It analyses fog-risk conditions along a planned route, provides advance multilingual voice alerts, and identifies nearby suggested places when severe fog conditions are detected.

## 🚨 Problem

Dense fog during Indian winters can significantly reduce highway visibility. Drivers may encounter dangerous conditions without sufficient advance warning.

FogGuard aims to improve driver awareness by providing route-based fog-risk information and voice alerts in the driver's preferred language.

## ✨ Key Features

- **Journey Planning:** Enter an origin and destination to plan a journey.
- **Route-Based Fog Analysis:** Divide a planned route into sections and assess fog-risk levels.
- **Fog Risk Alerts:** Identify moderate, high and severe fog-risk sections.
- **Multilingual Voice Alerts:** Deliver spoken warnings in the selected language.
- **Nearby Place Recommendations:** Retrieve nearby suggested places during severe-fog scenarios, including their approximate distance.
- **Location Awareness:** Use the driver's current location during an active journey.

## 🏗️ Architecture

FogGuard follows a mobile-client and serverless-backend architecture.

```text
       Driver
          |
          v
  React Native + Expo
       Mobile App
          |
          v
    Amazon API Gateway
          |
          v
      AWS Lambda
   Node.js + TypeScript
          |
     +----+---------+
     |              |
     v              v
 Route Planning   Nearby Places
     |              |
     v              v
 Google Maps     Google Places
     |
     v
 Fog Risk Analysis
     |
     v
 Route + Fog Data
     |
     v
 Mobile App
     |
     v
 Voice Alerts
```

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Mobile application | React Native, Expo, TypeScript |
| Backend | Node.js, TypeScript |
| Cloud API | Amazon API Gateway |
| Serverless compute | AWS Lambda |
| Deployment | AWS SAM |
| Mapping and routing | Google Maps APIs |
| Nearby places | Google Places API |
| Voice alerts | Text-to-speech audio integration |

## ☁️ AWS Implementation

AWS provides the serverless backend infrastructure for FogGuard.

- **Amazon API Gateway:** Exposes backend endpoints to the mobile application.
- **AWS Lambda:** Executes backend request handling and application logic.
- **AWS SAM:** Defines, builds and deploys the serverless application.
- **AWS Region:** Asia Pacific (Mumbai), `ap-south-1`.

The mobile application communicates with the backend through API Gateway. Lambda processes requests, integrates external geographical services and returns the required information.

## 📱 Application Workflow

1. The driver opens FogGuard and selects a preferred language.
2. The driver enters the journey destination.
3. The application requests route planning and fog analysis.
4. The backend analyses the route and returns fog-risk sections.
5. During an active journey, the application monitors route progress.
6. When an upcoming fog-risk section is detected, a voice warning is announced.
7. In severe-fog scenarios, the application retrieves nearby suggested places and announces their approximate distance.

## 🚀 Repository Structure

```text
FogGaurd/
├── backend/
│   └── AWS serverless backend
│
├── fog-companion-mobile/
│   └── React Native mobile application
│
└── README.md
```

## ⚙️ Getting Started

### Prerequisites

- Node.js
- npm
- AWS CLI
- AWS SAM CLI
- Expo development environment
- Google Maps and Places API credentials

### Backend

Navigate to the backend directory:

```bash
cd backend
npm install
```

Configure the required environment variables and AWS credentials before building and deploying.

```bash
sam build
sam deploy
```

### Mobile Application

Navigate to the mobile application directory:

```bash
cd fog-companion-mobile
npm install
```

Configure the backend API endpoint and required application settings, then start Expo:

```bash
npx expo start
```

Refer to the respective project configuration files for additional setup requirements.

## 🔐 Security

- Do not commit API keys, AWS credentials or environment files.
- Use environment-specific configuration for sensitive values.
- Restrict API keys to the required services.
- Keep local secrets outside version control.

## ⚠️ Current Limitations

- Nearby places are suggestions, not verified safe stopping locations.
- Distances to suggested places are approximate straight-line distances, not guaranteed driving distances.
- Fog-risk assessments and alerts should be treated as decision-support information, not a replacement for road signs, official weather advisories or driver judgement.
- Severe-fog demonstration scenarios may use a temporary test override.

## 🎯 Vision

FogGuard aims to make winter highway journeys more informed, accessible and safety-conscious through route-aware fog warnings and timely voice guidance.

**Built for Winter Hacks 2026.**
