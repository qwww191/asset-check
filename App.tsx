import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, StyleSheet } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';

/**
 * The whole app is the page in android/app/src/main/assets/www (built from web/ by scripts/make-www.mjs).
 * This shell only gives it what a page cannot do itself: the Android back button, the colour behind the
 * status bar, and handing an exported file to the system share sheet. Nothing here uses the network.
 */
const PAGE = 'file:///android_asset/www/index.html';

type PageMessage =
  | { type: 'theme'; bg: string }
  | { type: 'back'; handled: boolean }
  | { type: 'save-file'; filename: string; text: string };

const ASK_PAGE_TO_GO_BACK =
  "window.ReactNativeWebView.postMessage(JSON.stringify({type:'back',handled:!!(window.jodBack&&window.jodBack())}));true;";

export default function App() {
  // WebView's own props type needs an explicit (empty) extra-props argument to resolve under strict TypeScript
  const web = useRef<WebView<{}>>(null);
  const [frame, setFrame] = useState('#F3F5F4');

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      web.current?.injectJavaScript(ASK_PAGE_TO_GO_BACK);
      return true;
    });
    return () => sub.remove();
  }, []);

  const tellPage = useCallback((text: string) => {
    web.current?.injectJavaScript(`window.jodNotify&&window.jodNotify(${JSON.stringify(text)});true;`);
  }, []);

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      let message: PageMessage;
      try {
        message = JSON.parse(event.nativeEvent.data) as PageMessage;
      } catch {
        return;
      }
      if (message.type === 'theme') {
        if (/^#[0-9a-fA-F]{6}$/.test(message.bg)) setFrame(message.bg);
      } else if (message.type === 'back') {
        if (!message.handled) BackHandler.exitApp();
      } else if (message.type === 'save-file') {
        try {
          const name = String(message.filename).replace(/[\\/:*?"<>|]/g, '_');
          const file = new File(Paths.cache, name);
          file.create({ overwrite: true });
          await file.write(String(message.text));
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(file.uri, {
              mimeType: name.endsWith('.csv') ? 'text/csv' : 'application/json',
              dialogTitle: name,
            });
          } else {
            tellPage('เครื่องนี้ไม่มีหน้าต่างแชร์ไฟล์');
          }
        } catch {
          tellPage('บันทึกไฟล์ไม่สำเร็จ ลองอีกครั้ง');
        }
      }
    },
    [tellPage],
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.fill, { backgroundColor: frame }]} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.fill} behavior="padding">
          <WebView<{}>
            ref={web}
            style={[styles.fill, { backgroundColor: frame }]}
            source={{ uri: PAGE }}
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={(request) => request.url.startsWith('file://') || request.url.startsWith('about:')}
            onMessage={onMessage}
            javaScriptEnabled
            domStorageEnabled
            allowFileAccess
            allowFileAccessFromFileURLs
            allowUniversalAccessFromFileURLs
            setSupportMultipleWindows={false}
            overScrollMode="never"
            textZoom={100}
            showsVerticalScrollIndicator={false}
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
