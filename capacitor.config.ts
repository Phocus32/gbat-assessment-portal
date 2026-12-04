import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.learnersconnect.app",
  appName: "Learners Connect",
  webDir: "mobile-shell",
  server: {
    url: process.env.CAPACITOR_SERVER_URL || "https://learnersconnect.vercel.app",
    androidScheme: "https",
    errorPath: "offline.html",
    allowNavigation: ["learnersconnect.vercel.app"]
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"]
    }
  }
};

export default config;
