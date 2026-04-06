# Institute Library Management System

A professional, aesthetic library portal built with React, Vite, and Firebase. This system provides a seamless experience for both students (Member Portal) and staff (Admin HQ) to manage academic resources.

## 🚀 Deployment Instructions for GitHub

### 1. Repository Setup
1. Create a new repository on GitHub.
2. Push this project to your repository.
3. In your GitHub Repository, go to **Settings** > **Pages**.
4. Under **Build and deployment** > **Source**, select **GitHub Actions**.

### 2. Automated Deployment
The included `.github/workflows/deploy.yml` will automatically build and publish your site to GitHub Pages whenever you push to the `main` branch.

### 3. Firebase Configuration
Ensure your `src/firebase.js` contains the correct API keys. For security in a production environment, you may eventually want to use environment variables, but the current keys are functional for this client-side application.

## 🛠 Features
- **Member Portal**: Browse assets, check availability, and view personal circulation ledger.
- **Admin HQ**: Manage inventory, process issue/return events, and monitor overdue assets.
- **Multipage Architecture**: Clean navigation between separate portal pages.
- **Real-time Sync**: Live updates via Firestore and automated logging to Google Sheets.
- **Responsive Design**: Mobile-friendly sidebar and grid layouts.
- **Adaptive Theme**: Dark/Light mode support with persistent user preference.

## 📦 Tech Stack
- **Frontend**: React 19, Vite 6
- **Database**: Firebase Firestore
- **Auth**: Firebase Authentication
- **Backend Logging**: Google Apps Script (Webhook)
- **Styling**: Vanilla CSS (Global Design System)

## 🏗 Local Development
1. `npm install`
2. `npm run dev`
3. Open `http://localhost:5173`
