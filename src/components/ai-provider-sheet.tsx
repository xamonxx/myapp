import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { checkProviderCapabilities } from '@/ai/ai-client';
import type { AiProviderConfig } from '@/ai/types';
import { AppIcon } from './app-icon';
import { BottomSheet } from './bottom-sheet';
import { FormField } from './form-field';
import { Alert, AlertDescription, AlertTitle, Badge, Button, Card, useShadcnTokens } from './ui';
import { font } from '@/theme';

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_CHAT_MODEL = 'gpt-4.1-mini';
const DEFAULT_TRANSCRIPTION_MODEL = 'whisper-1';
const DEFAULT_VISION_MODEL = 'gpt-4.1-mini';

type AiProviderSheetProps = {
  visible: boolean;
  initialConfig: AiProviderConfig | null;
  saving: boolean;
  onClose: () => void;
  onSave: (config: AiProviderConfig) => Promise<void>;
  onRemove?: () => Promise<void>;
};

export function AiProviderSheet({ visible, initialConfig, saving, onClose, onSave, onRemove }: AiProviderSheetProps) {
  const tokens = useShadcnTokens();
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [apiKey, setApiKey] = useState('');
  const [chatModel, setChatModel] = useState(DEFAULT_CHAT_MODEL);
  const [transcriptionModel, setTranscriptionModel] = useState(DEFAULT_TRANSCRIPTION_MODEL);
  const [visionModel, setVisionModel] = useState(DEFAULT_VISION_MODEL);
  const [checking, setChecking] = useState(false);
  const [capabilities, setCapabilities] = useState<AiProviderConfig['capabilities']>();
  const checkController = useRef<AbortController | null>(null);

  function invalidateCheck() {
    checkController.current?.abort();
    checkController.current = null;
    setChecking(false);
    setCapabilities(undefined);
  }

  useEffect(() => {
    if (!visible) return;
    setChecking(false);
    setBaseUrl(initialConfig?.baseUrl ?? DEFAULT_BASE_URL);
    setApiKey(initialConfig?.apiKey ?? '');
    setChatModel(initialConfig?.chatModel ?? initialConfig?.model ?? DEFAULT_CHAT_MODEL);
    setTranscriptionModel(initialConfig?.transcriptionModel ?? DEFAULT_TRANSCRIPTION_MODEL);
    setVisionModel(initialConfig?.visionModel ?? initialConfig?.chatModel ?? initialConfig?.model ?? DEFAULT_VISION_MODEL);
    setCapabilities(initialConfig?.capabilities);
    return () => {
      checkController.current?.abort();
      checkController.current = null;
    };
  }, [initialConfig, visible]);

  const nextConfig = useMemo<AiProviderConfig>(
    () => ({
      baseUrl,
      apiKey,
      model: chatModel,
      chatModel,
      transcriptionModel,
      visionModel,
      capabilities,
    }),
    [apiKey, baseUrl, capabilities, chatModel, transcriptionModel, visionModel],
  );

  async function checkCapabilities() {
    if (checkController.current) return;
    const controller = new AbortController();
    checkController.current = controller;
    setChecking(true);
    try {
      const result = await checkProviderCapabilities(nextConfig, controller.signal);
      if (!controller.signal.aborted) setCapabilities(result);
    } finally {
      if (checkController.current === controller) {
        checkController.current = null;
        setChecking(false);
      }
    }
  }

  const requiredMissing = !baseUrl.trim() || !apiKey.trim() || !chatModel.trim();

  return (
    <BottomSheet visible={visible} title="Provider AI" onClose={onClose} avoidKeyboard>
      <Alert icon="shield">
        <AlertTitle>Kredensial tersimpan lokal</AlertTitle>
        <AlertDescription>
          {Platform.OS === 'web' ? 'API key disimpan di penyimpanan lokal browser.' : 'API key disimpan di SecureStore perangkat.'}{' '}
          Saat Asisten digunakan, penyedia ini menerima pesan, data rekening, transaksi terbaru, utang, tabungan, daftar penerima, serta foto atau rekaman yang kamu kirim.
        </AlertDescription>
      </Alert>

      <FormField
        label="Base URL"
        value={baseUrl}
        onChangeText={(value) => { invalidateCheck(); setBaseUrl(value); }}
        autoCapitalize="none"
        keyboardType="url"
        placeholder={DEFAULT_BASE_URL}
      />
      <FormField
        label="API key"
        value={apiKey}
        onChangeText={(value) => { invalidateCheck(); setApiKey(value); }}
        autoCapitalize="none"
        secureTextEntry
        placeholder="sk-..."
      />
      <FormField
        label="Model chat"
        value={chatModel}
        onChangeText={(value) => { invalidateCheck(); setChatModel(value); }}
        autoCapitalize="none"
        placeholder={DEFAULT_CHAT_MODEL}
      />
      <FormField
        label="Model suara"
        value={transcriptionModel}
        onChangeText={(value) => { invalidateCheck(); setTranscriptionModel(value); }}
        autoCapitalize="none"
        placeholder={DEFAULT_TRANSCRIPTION_MODEL}
      />
      <FormField
        label="Model foto/vision"
        value={visionModel}
        onChangeText={(value) => { invalidateCheck(); setVisionModel(value); }}
        autoCapitalize="none"
        placeholder={DEFAULT_VISION_MODEL}
      />

      {capabilities ? (
        <Card variant="muted" size="sm">
          {(['chat', 'transcription', 'vision'] as const).map((name) => {
            const supported = capabilities[name].supported;
            return (
              <View key={name} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AppIcon
                  name={supported ? 'check-circle' : 'alert-circle'}
                  size={15}
                  color={supported ? tokens.success : tokens.destructive}
                />
                <Text style={{ flex: 1, fontFamily: font.regular, fontSize: 12.5, lineHeight: 17, color: tokens.foreground }}>
                  {capabilities[name].message}
                </Text>
                <Badge variant={supported ? 'success' : 'destructive'}>
                  {name}
                </Badge>
              </View>
            );
          })}
        </Card>
      ) : null}

      <View style={{ gap: 8 }}>
        <Button
          variant="outline"
          icon="activity"
          loading={checking}
          disabled={saving || requiredMissing}
          onPress={() => void checkCapabilities()}
        >
          Cek kemampuan
        </Button>
        <Button
          variant="default"
          icon="check"
          loading={saving}
          disabled={checking || requiredMissing}
          onPress={() => void onSave(nextConfig)}
        >
          Simpan provider
        </Button>
        {initialConfig && onRemove ? (
          <Button
            variant="destructive"
            icon="trash"
            disabled={saving || checking}
            onPress={() => void onRemove()}
          >
            Hapus provider
          </Button>
        ) : null}
      </View>
    </BottomSheet>
  );
}
