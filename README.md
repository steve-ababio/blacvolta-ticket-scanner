# BlacVolta Check-In — Ticket Merchant & Gate Mobile App

A cross-platform **React Native + Expo (TypeScript)** mobile application for authorised ticket merchants, event organisers' gate staff, and administrators to securely access permitted events and verify attendee tickets via live camera QR scanning or manual ticket-code entry.

## Core Security & Business Principles
- **Authoritative Backend Validation (`POST /api/tickets/check-in`)**: The mobile app never decides ticket validity locally. Every QR payload or manual ticket code is verified and atomically redeemed on the BlacVolta ticketing backend (`https://api.blacvolta.com`).
- **No Unconfirmed Offline Acceptance**: A network timeout, offline state, or 5xx error never resolves to `ACCEPTED`. Instead, it displays an unmistakable **Verification Unconfirmed — Do Not Admit Yet** warning with one-tap retry using the same idempotency key.
- **Duplicate & Concurrent Scan Protection**: Combines client-side QR frame debounce (`useQrScannerLock`) with request-level `X-Idempotency-Key` headers.
- **Hardware-Backed Credential Storage**: Access and refresh tokens are stored in iOS Keychain / Android Keystore via `expo-secure-store`, with automatic 401 token refresh rotation and session revocation handling.

## Project Structure
```
blacvolta-checkin/
├── app/                                   # Expo Router navigation & screens
│   ├── _layout.tsx                        # Root providers & status bar
│   ├── index.tsx                          # Splash & secure session restoration
│   ├── login.tsx                          # Sign-in screen with support/reset links
│   └── (app)/                             # Authenticated route group
│       ├── _layout.tsx                    # Session guard
│       ├── profile.tsx                    # Profile, merchant info, support & sign-out
│       └── events/
│           ├── index.tsx                  # Permission-scoped events list, search & filters
│           └── [id]/
│               ├── index.tsx              # Event details, attendance metrics & scan eligibility
│               ├── scan.tsx               # Live QR scanner, torch toggle & lifecycle handling
│               ├── manual-entry.tsx       # Manual ticket-code entry
│               ├── result.tsx             # Outdoor-legible verification outcome screen
│               └── history.tsx            # Masked verification audit history
├── src/
│   ├── config/env.ts                      # Environment configuration (dev/staging/prod)
│   ├── domain/
│   │   ├── models.ts                      # Typed DTOs (TicketData, BvEvent, VerificationResult)
│   │   ├── verificationMapper.ts          # Authoritative response/error -> 8 outcome states mapper
│   │   ├── eventEligibility.ts            # Ongoing/Upcoming/Completed/Cancelled/Paused rules
│   │   └── __tests__/                     # Domain unit tests
│   ├── services/
│   │   ├── apiClient.ts                   # Axios instance, Bearer auth & 401 refresh queue
│   │   ├── authService.ts                 # Login, token refresh & logout
│   │   ├── eventService.ts                # Role-scoped event fetching
│   │   ├── verificationService.ts         # POST /api/tickets/check-in integration
│   │   └── __tests__/                     # API integration tests
│   ├── storage/secureStorage.ts           # SecureStore token manager & masked history store
│   ├── context/                           # AuthContext & EventVerificationContext
│   ├── hooks/                             # useTicketVerification, useQrScannerLock, useNetworkStatus, useGateFeedback
│   ├── components/                        # ConnectionBanner, StatusBadge, EventCardItem
│   └── theme/colors.ts                    # High-contrast outdoor-legible color tokens
```

## Setup & Commands

1. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and adjust if needed:
   ```bash
   cp .env.example .env
   ```

2. **Start the Expo Development Server**:
   ```bash
   npm start
   # or target a specific platform:
   npm run ios
   npm run android
   npm run web
   ```

3. **Run Unit & Integration Tests & Typecheck**:
   ```bash
   npm test
   npm run typecheck
   ```

