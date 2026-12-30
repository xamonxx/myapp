import { useState, type ReactNode } from 'react';
import { Text, View, type TextProps, type ViewProps } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { CollapsibleContent } from '@/components/collapsible';
import { PressableScale } from '@/components/pressable-scale';
import { font } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { uiIcons } from '@/theme/icons';
import { useShadcnTokens } from './tokens';

export type TraceStatus = 'idle' | 'running' | 'success' | 'error';

/**
 * Komponen jejak langkah AI & aksi gaya `ui.shadcn.com/docs/changelog/2026-10-ai-elements`.
 */
export function Trace({ style, children, ...props }: ViewProps & { children: ReactNode }) {
  const tokens = useShadcnTokens();
  return (
    <View
      style={[
        {
          width: '100%',
          gap: 6,
          padding: 10,
          borderRadius: tokens.radius.md,
          borderCurve: 'continuous',
          backgroundColor: tokens.card,
          borderWidth: 1,
          borderColor: tokens.border,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function TraceLine({
  status = 'idle',
  style,
  children,
  ...props
}: ViewProps & { status?: TraceStatus; children: ReactNode }) {
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          minHeight: 24,
        },
        style,
      ]}
      data-status={status}
      {...props}
    >
      {children}
    </View>
  );
}

export function TraceIcon({
  name,
  status = 'idle',
}: {
  name?: Glyph;
  status?: TraceStatus;
}) {
  const tokens = useShadcnTokens();
  const resolvedIcon: Glyph =
    name ??
    (status === 'running'
      ? 'loader-circle'
      : status === 'success'
        ? 'check-circle'
        : status === 'error'
          ? 'alert-circle'
          : 'clipboard-check');
  const color =
    status === 'success'
      ? tokens.success
      : status === 'error'
        ? tokens.destructive
        : status === 'running'
          ? tokens.brand
          : tokens.mutedForeground;

  return <AppIcon name={resolvedIcon} size={14} color={color} />;
}

export function TraceTitle({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
          flex: 1,
          fontFamily: font.medium,
          fontSize: 12.5,
          lineHeight: 17,
          color: tokens.foreground,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function TraceCollapsible({
  title,
  status = 'idle',
  icon,
  defaultOpen = false,
  trailing,
  children,
}: {
  title: string;
  status?: TraceStatus;
  icon?: Glyph;
  defaultOpen?: boolean;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const tokens = useShadcnTokens();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={title}
          scaleTo={0.99}
          onPress={() => setOpen((current) => !current)}
          containerStyle={{ flex: 1 }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26 }}
        >
          <TraceIcon name={icon} status={status} />
          <TraceTitle>{title}</TraceTitle>
          <AppIcon name={open ? uiIcons.chevronUp : uiIcons.chevronDown} size={14} color={tokens.mutedForeground} />
        </PressableScale>
        {trailing}
      </View>
      <CollapsibleContent open={open}>
        <View
          style={{
            marginLeft: 7,
            paddingLeft: 13,
            borderLeftWidth: 1,
            borderLeftColor: tokens.border,
            gap: 6,
            paddingVertical: 2,
          }}
        >
          {children}
        </View>
      </CollapsibleContent>
    </View>
  );
}
