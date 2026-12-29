# Trusted browser login on GitHub Pages

The Pages build loads cabinet/device-access.js. The older Cloudflare adapter is for staging. Production uses the Supabase teacher-device Edge Function and scripts/teacher-device/edge.sql. Never serve the scripts folder from Pages.

The two slots are for browser profiles. Select the teacher option on the email login form. Open the confirmation in the same profile, set a personal four-digit PIN twice and then sign in. Use Lock to end the grant or Forget device to free the slot. A lost device can also be removed by revoking its Supabase Auth session. The grant lasts 15 minutes and pairing expires after at most seven days.

The public function accepts a signed browser envelope. Enrollment requires a new verified OTP session for the single owner recorded at installation. Only service_role can call the RPC. The production function entry point is edge.ts, deployed as index.ts alongside a private roster.ts exporting roster() from the existing all-data mapping. Keep the roster adapter and NGE_QUICK_PEPPER in the private deployment workspace. Never copy the all-data credential check into this repository. Rotating the pepper invalidates PIN checks and requires re-enrollment.

Run check-edge.sql against a disposable local restore only. Run node scripts/teacher-device/check-browser.cjs with a freshly built _site path. The browser test uses simulated server responses and checks signatures. For a live check use a real teacher email in the intended browser. Do not use production for test enrollments.

To disable the feature, remove the teacher-device Edge Function, expire its grants and restore the previous Pages release from backup/before-device-521cf64b. Preserve database backups privately. Do not drop the school or lab schemas.
