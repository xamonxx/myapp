import { Text, TextInput, View } from 'react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { PressableScale } from '@/components/pressable-scale';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Attachment,
  AttachmentContent,
  AttachmentMedia,
  AttachmentRemove,
  AttachmentTitle,
  Avatar,
  AvatarBadge,
  AvatarFallback,
  Badge,
  Bubble,
  BubbleContent,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
  Marker,
  MarkerContent,
  Message,
  MessageContent,
  Progress,
  Separator,
  Skeleton,
  Suggestion,
  Suggestions,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  Trace,
  TraceCollapsible,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from './index';

function findByLabel(tree: ReactTestRenderer, label: string): ReactTestInstance {
  const match = tree.root.findAllByType(PressableScale).find((node: ReactTestInstance) => node.props.accessibilityLabel === label);
  if (!match) throw new Error(`Element not found for accessibilityLabel="${label}"`);
  return match;
}

describe('shadcn/ui primitives', () => {
  let tree: ReactTestRenderer;
  afterEach(() => act(() => tree?.unmount()));

  it('Button memanggil onPress saat aktif dan menahan press saat loading/disabled', () => {
    const onPress = jest.fn();
    act(() => {
      tree = renderer.create(
        <Button variant="default" accessibilityLabel="Kirim" onPress={onPress}>
          Kirim
        </Button>,
      );
    });

    const pressable = findByLabel(tree, 'Kirim');
    act(() => pressable.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);

    onPress.mockClear();
    act(() => {
      tree.update(
        <Button variant="destructive" loading accessibilityLabel="Kirim" onPress={onPress}>
          Kirim
        </Button>,
      );
    });

    const busyBtn = findByLabel(tree, 'Kirim');
    expect(busyBtn.props.disabled).toBe(true);
    act(() => busyBtn.props.onPress?.());
    expect(onPress).not.toHaveBeenCalled();
  });

  it('InputGroup, InputGroupTextarea, dan InputGroupButton terkomposisi rapi', () => {
    const onChangeText = jest.fn();
    const onSend = jest.fn();
    act(() => {
      tree = renderer.create(
        <InputGroup>
          <InputGroupTextarea value="Halo" onChangeText={onChangeText} placeholder="Tulis..." />
          <InputGroupAddon align="block-end">
            <InputGroupButton icon="send" accessibilityLabel="Kirim" onPress={onSend} />
          </InputGroupAddon>
        </InputGroup>,
      );
    });

    const input = tree.root.findByType(TextInput);
    expect(input.props.value).toBe('Halo');
    expect(input.props.multiline).toBe(true);

    act(() => findByLabel(tree, 'Kirim').props.onPress());
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('merender Card, Badge, Empty, Alert, Avatar, Marker, Attachment, Message, Bubble, Trace, dan Suggestions', () => {
    const onRemove = jest.fn();
    const onSuggest = jest.fn();

    act(() => {
      tree = renderer.create(
        <>
          <Card>
            <CardHeader>
              <CardTitle>Ringkasan</CardTitle>
              <Badge variant="success">Aktif</Badge>
            </CardHeader>
            <Separator />
            <CardContent>
              <Avatar>
                <AvatarFallback>AI</AvatarFallback>
                <AvatarBadge />
              </Avatar>
            </CardContent>
          </Card>

          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Text>*</Text>
              </EmptyMedia>
              <EmptyTitle>Kosong</EmptyTitle>
              <EmptyDescription>Belum ada pesan</EmptyDescription>
            </EmptyHeader>
          </Empty>

          <Alert variant="warning">
            <AlertTitle>Info</AlertTitle>
            <AlertDescription>Periksa kembali</AlertDescription>
          </Alert>

          <Marker variant="separator">
            <MarkerContent>Hari ini</MarkerContent>
          </Marker>

          <Message align="end">
            <MessageContent>
              <Bubble variant="default" align="end">
                <Attachment size="sm">
                  <AttachmentMedia variant="icon" size="sm" />
                  <AttachmentContent>
                    <AttachmentTitle>Struk.jpg</AttachmentTitle>
                  </AttachmentContent>
                  <AttachmentRemove onPress={onRemove} />
                </Attachment>
                <BubbleContent>Catat kopi 25000</BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>

          <Trace>
            <TraceCollapsible title="1 langkah" defaultOpen>
              <TraceLine status="success">
                <TraceIcon status="success" />
                <TraceTitle>Terverifikasi</TraceTitle>
              </TraceLine>
            </TraceCollapsible>
          </Trace>

          <Suggestions>
            <Suggestion label="Cek saldo" onPress={onSuggest} />
          </Suggestions>
        </>,
      );
    });

    act(() => findByLabel(tree, 'Hapus lampiran').props.onPress());
    expect(onRemove).toHaveBeenCalledTimes(1);

    act(() => findByLabel(tree, 'Cek saldo').props.onPress());
    expect(onSuggest).toHaveBeenCalledTimes(1);
  });

  it('merender Switch, Tabs, Progress, dan Skeleton dengan aksesibilitas serta interaksi lengkap', () => {
    const onCheckedChange = jest.fn();
    const onSelectAll = jest.fn();
    const onSelectIncome = jest.fn();

    act(() => {
      tree = renderer.create(
        <>
          <Switch checked={false} accessibilityLabel="Kunci PIN" onCheckedChange={onCheckedChange} />
          <Tabs>
            <TabsList>
              <TabsTrigger active label="Semua" onPress={onSelectAll} />
              <TabsTrigger active={false} label="Masuk" onPress={onSelectIncome} />
            </TabsList>
          </Tabs>
          <Progress value={0.65} label="Progres target" />
          <Progress value={1.5} label="Progres penuh" />
          <Skeleton width={120} height={14} delay={1} />
        </>,
      );
    });

    const sw = findByLabel(tree, 'Kunci PIN');
    expect(sw.props.accessibilityRole).toBe('switch');
    expect(sw.props.accessibilityState).toEqual({ checked: false, disabled: false });
    act(() => sw.props.onPress());
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    const activeTab = findByLabel(tree, 'Semua');
    expect(activeTab.props.accessibilityRole).toBe('tab');
    expect(activeTab.props.accessibilityState).toEqual({ selected: true });
    act(() => activeTab.props.onPress?.());
    expect(onSelectAll).not.toHaveBeenCalled();

    const idleTab = findByLabel(tree, 'Masuk');
    expect(idleTab.props.accessibilityState).toEqual({ selected: false });
    act(() => idleTab.props.onPress());
    expect(onSelectIncome).toHaveBeenCalledTimes(1);

    const progressBars = tree.root
      .findAllByType(View)
      .filter((node) => node.props.accessibilityRole === 'progressbar');
    expect(progressBars[0].props.accessibilityLabel).toBe('Progres target');
    expect(progressBars[0].props.accessibilityValue).toEqual({ min: 0, max: 100, now: 65 });
    expect(progressBars[1].props.accessibilityValue).toEqual({ min: 0, max: 100, now: 100 });

    const skeletons = tree.root.findAllByType(Skeleton);
    expect(skeletons).toHaveLength(1);
    expect(skeletons[0].props.width).toBe(120);
  });
});
