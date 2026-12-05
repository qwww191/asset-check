import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, StyleSheet } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';

/**
 * The whole app is the page in android/app/src/main/assets/www (built from web/ by scripts/make-www.mjs).
 * This shell only gives it what a page cannot do itself: the Android back button, the colour behind the
 * status bar, handing an exported file to the system share sheet, the phone's photo picker (several slips in
 * one go) and pictures shared to the app from another app (a bank app's slip). Nothing here uses the network.
 */
const PAGE = 'file:///android_asset/www/index.html';

type PageMessage =
  | { type: 'theme'; bg: string }
  | { type: 'back'; handled: boolean }
  | { type: 'save-file'; filename: string; text: string }
  | { type: 'ready' }
  | { type: 'pick-images'; scope: string; limit: number };

type Picture = { uri: string; mime?: string | null };
type PictureTarget = { scope?: 'add' | 'edit'; shared?: boolean };
type ShareRecord = { uris: string[]; prints: string[] };

const ASK_PAGE_TO_GO_BACK =
  "window.ReactNativeWebView.postMessage(JSON.stringify({type:'back',handled:!!(window.jodBack&&window.jodBack())}));true;";

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** A cheap mark of a picture's bytes (length plus a hash of evenly spaced samples), to tell two shares apart. */
function fingerprint(data: string): string {
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(data.length / 4096));
  for (let i = 0; i < data.length; i += step) {
    hash ^= data.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${data.length}:${(hash >>> 0).toString(16)}`;
}

/* The last share this app took is remembered on disk: when Android restarts an app that was first opened by
   a share, it hands the same share over again, and that repeat must not attach the slip a second time. */
const LAST_SHARE = 'last-share.json';
async function readShareRecord(): Promise<ShareRecord | null> {
  try {
    const file = new File(Paths.document, LAST_SHARE);
    if (!file.exists) return null;
    const saved = JSON.parse(await file.text());
    if (!saved || !Array.isArray(saved.uris) || !Array.isArray(saved.prints)) return null;
    return { uris: saved.uris.map(String), prints: saved.prints.map(String) };
  } catch {
    return null;
  }
}
async function writeShareRecord(record: ShareRecord): Promise<void> {
  try {
    const file = new File(Paths.document, LAST_SHARE);
    file.create({ overwrite: true });
    await file.write(JSON.stringify(record));
  } catch {
    // without the record a repeated share is attached again; nothing else depends on it
  }
}

export default function App() {
  // WebView's own props type needs an explicit (empty) extra-props argument to resolve under strict TypeScript
  const web = useRef<WebView<{}>>(null);
  const [frame, setFrame] = useState('#F3F5F4');
  const [pageReady, setPageReady] = useState(false);
  const picking = useRef(false);
  const passing = useRef(false);
  // what was shared to the app at the moment it started, if it was started by a share
  const [startShare] = useState<string[]>(() => {
    try {
      return Sharing.getSharedPayloads().map((payload) => payload.value);
    } catch {
      return [];
    }
  });
  const startShareOpen = useRef(true);
  const { resolvedSharedPayloads, isResolving, error: shareError, clearSharedPayloads } = Sharing.useIncomingShare();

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

  /**
   * Reads the pictures one at a time and, when a target is given, hands each to the page as a data URL (the page
   * shrinks it, attaches it and reads the amount). Returns one fingerprint per picture, '' where it could not be read.
   */
  const sendPictures = useCallback(
    async (pictures: Picture[], target: PictureTarget | null): Promise<string[]> => {
      const prints: string[] = [];
      let sent = 0;
      for (const picture of pictures) {
        try {
          const data = await new File(picture.uri.replace(/^file:\/+/, 'file:///')).base64();
          if (target) {
            const kind = picture.mime && /^image\/[a-z0-9.+-]+$/i.test(picture.mime) ? picture.mime : 'image/jpeg';
            const message = { ...target, first: sent === 0, total: pictures.length, data: `data:${kind};base64,${data}` };
            web.current?.injectJavaScript(`window.jodImage&&window.jodImage(${JSON.stringify(message)});true;`);
          }
          sent += 1;
          prints.push(fingerprint(data));
        } catch {
          prints.push('');
        }
      }
      if (target && sent < pictures.length) tellPage(`เปิดรูปไม่ได้ ${pictures.length - sent} รูป ลองอีกครั้ง`);
      return prints;
    },
    [tellPage],
  );

  // Slips shared from another app: wait until the page is up, hand them over, then forget the share.
  useEffect(() => {
    if (!pageReady || passing.current || isResolving) return;
    if (shareError) {
      tellPage('รับรูปที่แชร์มาไม่สำเร็จ ลองแชร์อีกครั้ง');
      clearSharedPayloads();
      return;
    }
    if (resolvedSharedPayloads.length === 0) return;
    const shared = resolvedSharedPayloads;
    passing.current = true;
    (async () => {
      try {
        const pictures: Picture[] = [];
        const uris: string[] = [];
        for (const payload of shared) {
          const mime = payload.contentMimeType ?? payload.mimeType ?? '';
          if (payload.contentUri && (payload.contentType === 'image' || mime.startsWith('image/')) && pictures.length < 10) {
            pictures.push({ uri: payload.contentUri, mime });
            uris.push(payload.value);
          }
        }
        const fromStart = startShareOpen.current && sameList(shared.map((payload) => payload.value), startShare);
        startShareOpen.current = false;
        if (pictures.length === 0) {
          if (!fromStart) tellPage('แอปนี้รับได้เฉพาะรูปสลิป');
          return;
        }
        if (fromStart) {
          const last = await readShareRecord();
          if (last && sameList(last.uris, uris)) {
            const prints = await sendPictures(pictures, null);
            if (prints.every((print) => print === '') || sameList(prints, last.prints)) return; // the repeat of a share already taken
          }
        }
        const prints = await sendPictures(pictures, { shared: true });
        if (prints.some((print) => print !== '')) await writeShareRecord({ uris, prints });
      } finally {
        passing.current = false;
        clearSharedPayloads();
      }
    })();
  }, [pageReady, isResolving, shareError, resolvedSharedPayloads, clearSharedPayloads, sendPictures, tellPage, startShare]);

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      let message: PageMessage;
      try {
        message = JSON.parse(event.nativeEvent.data) as PageMessage;
      } catch {
        return;
      }
      if (message.type === 'ready') {
        setPageReady(true);
      } else if (message.type === 'pick-images') {
        if (picking.current) return;
        picking.current = true;
        try {
          const limit = Math.max(1, Math.min(10, Math.floor(Number(message.limit)) || 1));
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            selectionLimit: limit,
            quality: 1,
          });
          if (!result.canceled) {
            await sendPictures(
              result.assets.map((asset) => ({ uri: asset.uri, mime: asset.mimeType })),
              { scope: message.scope === 'edit' ? 'edit' : 'add' },
            );
          }
        } catch {
          tellPage('เปิดตัวเลือกรูปไม่ได้ ลองอีกครั้ง');
        } finally {
          picking.current = false;
        }
      } else if (message.type === 'theme') {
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
    [tellPage, sendPictures],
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
            onLoadStart={() => setPageReady(false)}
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
