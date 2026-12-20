import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'

export const isNative = () => Capacitor.isNativePlatform()

/** Runs once at start-up. Does nothing in a normal browser. */
export async function initNative() {
  if (!isNative()) return
  document.documentElement.classList.add('native')

  try {
    await StatusBar.setStyle({ style: Style.Light }) // dark icons on the light header
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setOverlaysWebView({ overlay: false }) // app starts below the status bar, not underneath it
      await StatusBar.setBackgroundColor({ color: '#fcfdf9' })
    }
  } catch { /* status bar not available */ }

  // Android hardware / gesture back button
  App.addListener('backButton', () => {
    const menuOpen = document.getElementById('sidebar')?.getAttribute('aria-hidden') === 'false'
    if (menuOpen) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return }
    const atRoot = ['', '#', '#/', '#/dashboard', '#/farmer'].includes(window.location.hash)
    if (atRoot) App.exitApp()
    else window.history.back()
  })

  setTimeout(() => SplashScreen.hide().catch(() => {}), 300)
}