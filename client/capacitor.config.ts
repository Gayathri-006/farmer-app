import type { CapacitorConfig } from '@capacitor/cli'
import { loadEnv } from 'vite'

// Reads VITE_API_URL from client/.env.mobile to decide between dev (http) and production (https) mode.
const apiUrl = loadEnv('mobile', process.cwd(), '').VITE_API_URL ?? ''
const insecure = apiUrl.startsWith('http://')

const config: CapacitorConfig = {
  appId: 'com.harvest.portal',          // change to your own reverse-domain id before publishing
  appName: 'Harvest Portal',
  webDir: 'dist-mobile',
  server: {
    // With an http:// API the Android WebView must also use http, otherwise "mixed content" blocks requests.
    androidScheme: insecure ? 'http' : 'https',
    cleartext: insecure,
  },
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: '#fbfcf6' },
    StatusBar: { overlaysWebView: false, backgroundColor: '#FCFDF9', style: 'LIGHT' },
  },
}

export default config