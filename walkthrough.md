# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Spoofed Image Uploads | `src/utils/sanitization.ts`, `src/utils/colorTools.ts`, `src/components/CustomizerPanel.tsx` | 110, 175, 227 | Image uploads checked only browser-reported MIME type and size, allowing renamed non-image payloads (such as `.svg` or `.html` renamed to `.png`) into upload processing. | Medium | Fixed | Added `verifyImageMagicBytes` to inspect PNG, JPEG, and WebP binary headers and routed logo uploads through `optimizeLogoImageFile` to re-encode validated raster images as bounded WebP/PNG data URLs. |
| Unsafe URL & Color Attribute Handling | `src/utils/sanitization.ts`, `src/utils/svgExport.ts`, `src/services/firebaseService.ts` | 27, 49, 79, 350 | Website URLs used basic prefix checks without strict URL parsing, and custom palette hex strings lacked regex allowlisting on SVG export and Firestore read normalization. | Medium | Fixed | Enforced strict `new URL(...)` protocol validation (`http:`/`https:` only) in `sanitizeWebsiteUrl` and enforced strict hex regex validation (`sanitizeHexColor`) across palette builders, SVG exports, and Firestore reads. |
| Automated Bot & Brute-Force Sign-In Attempts | `src/components/AuthPage.tsx` | 38, 70, 98, 359 | Sign-in, sign-up, and password reset forms had no automated form submission trap, no progressive client cooldown, and accepted 6-character signup passwords. | Medium | Fixed | Added a hidden honeypot field (`website_confirm`), progressive exponential cooldown (`5s`–`30s`) after 3 consecutive failed attempts, and an 8-character minimum signup password requirement. |
| Post-Deletion Data Leak & Sync Race Condition | `src/App.tsx`, `src/services/firebaseService.ts`, `src/components/AccountModal.tsx` | 136, 224, 523 | Accounts could not be permanently deleted from Firestore + Auth, and pending 1.5s auto-save timers or legacy `localStorage` entries could retain or re-write stale card records after sign-out or deletion. | High | Fixed | Implemented `deleteUserAccount` with pre-deletion re-authentication, paginated Firestore card batch deletion, user profile deletion, Auth deletion, in-memory state reset, `localStorage` wipe (`clearUserLocalStorage`), and cancellation of pending sync timers via `isDeletingAccountRef`. |
| Redundant Firestore Writes & Eager Bundle Loading | `src/App.tsx`, `vite.config.ts` | 54, 305 | Switching cards triggered unnecessary debounced Firestore writes, and secondary tabs, modals, and export generators loaded eagerly on initial sign-in view. | Low | Fixed | Added `lastSyncedSnapshotRef` diffing to skip no-op Firestore writes, lazy-loaded secondary workspace views/modals and export modules, memoized card/QR components, and split vendor chunks in Vite. |
| Search Indexing & Cross-Origin Referrer Metadata | `index.html`, `src/App.tsx`, `public/robots.txt` | 5, 191 | Private workspace routes lacked `noindex, nofollow` meta updates, canonical URLs did not track route state, and `referrer` meta policy was unspecified. | Low | Fixed | Added `strict-origin-when-cross-origin` referrer policy, dynamic route `canonical`/`og:url`/`robots` tags (`index, follow` on auth entry pages; `noindex, nofollow` on protected workspace routes), `robots.txt`, and `sitemap.xml`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firestore Access Isolation | `firestore.rules` | Default-deny fallback blocks all unmatched paths; `/users/{uid}` disables collection listing and restricts read/write/delete to verified owner UID; `/cards/{cardId}` enforces `ownerId == request.auth.uid`, schema field allowlists, and `request.time` timestamp immutability. |
| Route Protection | `src/components/ProtectedRoute.tsx`, `src/App.tsx` | Unauthenticated visitors attempting to visit `/studio`, `/redesign`, `/cards`, or `/print` are redirected to `/signin` before protected workspace content mounts. |
| Safe Text & SVG Output | `src/utils/sanitization.ts`, `src/utils/svgExport.ts` | Plain-text inputs strip ASCII control characters, filenames are slugged, QR codes render via pure SVG `<path>` geometry without raw HTML injection, and exported SVGs escape XML entities and reject unsafe data URLs. |
| Dependency Audit (`bun audit`) | `package.json`, `bun.lock` | `bun audit` reported two advisories solely on transitive server-only `@grpc/grpc-js@1.9.16` (`firebase > @firebase/firestore > @grpc/grpc-js`), which is not bundled into the client browser build by Vite. Zero client runtime advisories remain. |

## PoC Verification

### Spoofed Non-Image File Renamed to PNG
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted / Spoofed Image Upload |
| Impact | Medium |
| Affected File | `src/utils/sanitization.ts:110`, `src/utils/colorTools.ts:175` |
| Test Scenario | Uploading an HTML/SVG script payload renamed to `logo.png` with `file.type === "image/png"`. |

#### How It Was Fixed
Both logo uploads and card reference uploads inspect the first 12 binary bytes of the file using `verifyImageMagicBytes` before decoding or storing any data URL, and logos are re-encoded via an offscreen canvas (`optimizeLogoImageFile`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `logo.png` passes initial `validateImageUpload(file)` MIME/size check (`src/utils/sanitization.ts:96`) | File enters `optimizeLogoImageFile(file)` |
| 2 | `verifyImageMagicBytes(file)` reads bytes `[0..11]` (`src/utils/sanitization.ts:110`) and compares against PNG (`89 50 4E 47`), JPEG (`FF D8 FF`), and WebP (`RIFF....WEBP`) | Magic bytes do not match any allowed raster header |
| 3 | `optimizeLogoImageFile` throws validation error (`src/utils/colorTools.ts:177`) | **Handled Safely** — Upload rejected before image decode or state persistence |

#### Conclusion
**Fix Verified** - Renamed SVG, HTML, or script files cannot bypass MIME inspection or enter card state or SVG exports.

---

### Post-Deletion Data Retention & Pending Sync Race Condition
#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Data Retention / Deletion Race Condition |
| Impact | High |
| Affected File | `src/services/firebaseService.ts:523`, `src/App.tsx:136` |
| Test Scenario | Triggering **Delete Account** immediately after editing a card (while the 1,500 ms Firestore auto-sync timer is pending) and verifying `localStorage` and Firestore state afterward. |

#### How It Was Fixed
Confirming account deletion cancels active sync timers, blocks subsequent cloud/local writes with `isDeletingAccountRef`, re-authenticates the user before touching Firestore, deletes all owned cards and user profile documents, wipes user-scoped and legacy `localStorage` keys, and deletes the Auth account.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User enters `"DELETE"` (and password if email/password provider) and confirms in `AccountModal` (`src/components/AccountModal.tsx:211`) | `onBeforeAccountDelete()` runs immediately |
| 2 | `handleBeforeAccountDelete` (`src/App.tsx:136`) sets `isDeletingAccountRef.current = true` and clears `syncTimerRef.current` | Pending debounced Firestore sync is aborted |
| 3 | `deleteUserAccount` (`src/services/firebaseService.ts:523`) re-authenticates first, batch-deletes all `cards` where `ownerId == user.uid`, deletes `users/${uid}`, calls `clearUserLocalStorage(user.uid)`, and invokes `deleteUser(user)` | Firestore records, `localStorage`, in-memory state, and Auth account are erased |
| 4 | `onAuthStateChanged` receives `null` (`src/App.tsx:224`) | Resets React state to neutral defaults and redirects to `/signin` |

#### Conclusion
**Fix Verified** - Account deletion leaves zero user PII or saved cards in Firestore, in-memory state, or browser `localStorage`, and aborts any queued auto-saves cleanly.

---

### Unsafe Protocol Injection in Website Input & Custom Palette Tokens
#### Summary
| Field | Value |
|---|---|
| Issue Type | Malicious URL Scheme & Attribute Injection |
| Impact | Medium |
| Affected File | `src/utils/sanitization.ts:27`, `src/utils/sanitization.ts:49`, `src/utils/svgExport.ts:79` |
| Test Scenario | Supplying `javascript:alert(1)` in the website field and `"#000000\" onload=\"alert(1)"` as a custom palette color before vCard/QR or SVG export. |

#### How It Was Fixed
`sanitizeWebsiteUrl` parses candidate URLs with the built-in `URL` constructor and allows only `http:` and `https:` protocols, while `sanitizeHexColor` strictly matches 3-, 6-, or 8-digit hex codes and falls back to safe defaults.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malicious website string enters `sanitizeWebsiteUrl("javascript:alert(1)")` (`src/utils/sanitization.ts:49`) | Lowercase check and `URL` protocol guard reject non-`http(s):` scheme and return `""` |
| 2 | Malformed color string enters `sanitizeHexColor` inside `buildCustomPalette` (`src/utils/colorTools.ts:128`), `fetchUserCards` (`src/services/firebaseService.ts:355`), and `generateFrontCardSvg` (`src/utils/svgExport.ts:79`) | Strict hex regex fails and returns `#1E2D2A` fallback |
| 3 | Exported `.vcf` or `.svg` artifact is generated | **Handled Safely** — Zero executable URI or XML attribute breakout |

#### Conclusion
**Fix Verified** - Neither website URLs nor custom color values can inject script URIs or break out of XML attributes in exported cards or QR payloads.

---

### Automated Bot & Brute-Force Authentication Attempts
#### Summary
| Field | Value |
|---|---|
| Issue Type | Automated Credential Stuffing / Bot Form Abuse |
| Impact | Medium |
| Affected File | `src/components/AuthPage.tsx:70`, `src/components/AuthPage.tsx:98`, `src/components/AuthPage.tsx:359` |
| Test Scenario | An automated script fills every input including the hidden `website_confirm` field, or submits repeated wrong passwords across consecutive requests. |

#### How It Was Fixed
Added a visually hidden `website_confirm` honeypot input (`sr-only`, `tabIndex={-1}`), raised minimum signup password length to 8 characters, and enforced exponential client cooldown (`5s`, `10s`, `20s`, `30s`) starting on the 3rd failed authentication attempt.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Bot populates `website_confirm` and triggers `handleSubmit` (`src/components/AuthPage.tsx:98`) | `honeypot.trim().length > 0` matches at line 100 and returns immediately before calling Firebase Auth |
| 2 | Repeated invalid password attempts reach `registerFailure` (`src/components/AuthPage.tsx:70`) | At attempt 3, `cooldownUntil` locks submit/Google/reset controls and starts countdown |

#### Conclusion
**Fix Verified** - Automated form-filling bots are blocked client-side before touching Firebase endpoints, and rapid brute-force retries are throttled with progressive cooldowns.
