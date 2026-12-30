import { Platform, Text, View, type TextStyle } from 'react-native';

import { useShadcnTokens } from '@/components/ui';
import { font } from '@/theme';

const webTextWrapStyle = Platform.OS === 'web'
  ? ({ overflowWrap: 'anywhere', wordBreak: 'break-word' } as unknown as TextStyle)
  : null;

const MONO_FONT = Platform.select({ ios: 'Menlo', default: 'monospace' });

function InlineText({ line, inverse = false }: { line: string; inverse?: boolean }) {
  const tokens = useShadcnTokens();
  const segments = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  const textColor = inverse ? tokens.primaryForeground : tokens.foreground;
  const codeBg = inverse
    ? tokens.dark
      ? 'rgba(9, 9, 11, 0.14)'
      : 'rgba(255, 255, 255, 0.16)'
    : tokens.muted;

  return (
    <Text
      style={[
        {
          fontFamily: font.regular,
          fontSize: 13.5,
          lineHeight: 20,
          color: textColor,
          maxWidth: '100%',
        },
        webTextWrapStyle,
      ]}
    >
      {segments.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={`${part}-${index}`} style={{ fontFamily: font.semibold, color: textColor }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <Text
              key={`${part}-${index}`}
              style={{
                fontFamily: MONO_FONT,
                fontSize: 12.5,
                backgroundColor: codeBg,
                color: textColor,
              }}
            >
              {` ${part.slice(1, -1)} `}
            </Text>
          );
        }
        return <Text key={`${part}-${index}`}>{part}</Text>;
      })}
    </Text>
  );
}

function isMarkdownTableRow(line: string) {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.split('|').length > 2;
}

function isMarkdownDividerRow(line: string) {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

function tableCells(line: string) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

export function MessageTable({ rows, inverse = false }: { rows: string[]; inverse?: boolean }) {
  const tokens = useShadcnTokens();
  const visibleRows = rows.filter((row) => !isMarkdownDividerRow(row)).map(tableCells);
  const maxColumns = Math.max(...visibleRows.map((row) => row.length));
  if (!visibleRows.length || maxColumns < 2) return null;

  const borderColor = inverse
    ? tokens.dark
      ? 'rgba(9, 9, 11, 0.22)'
      : 'rgba(255, 255, 255, 0.24)'
    : tokens.border;

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor,
        borderRadius: tokens.radius.md,
        borderCurve: 'continuous',
        overflow: 'hidden',
        backgroundColor: inverse ? 'transparent' : tokens.card,
      }}
    >
      {visibleRows.map((row, rowIndex) => (
        <View
          key={`${row.join('-')}-${rowIndex}`}
          style={{
            flexDirection: 'row',
            backgroundColor: rowIndex === 0 && !inverse ? tokens.muted : 'transparent',
            borderTopWidth: rowIndex ? 1 : 0,
            borderTopColor: borderColor,
          }}
        >
          {Array.from({ length: maxColumns }).map((_, cellIndex) => (
            <View
              key={`${rowIndex}-${cellIndex}`}
              style={{
                flex: 1,
                minWidth: 0,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderLeftWidth: cellIndex ? 1 : 0,
                borderLeftColor: borderColor,
              }}
            >
              <InlineText line={row[cellIndex] ?? ''} inverse={inverse} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

type Block =
  | { type: 'table'; rows: string[] }
  | { type: 'code'; lines: string[]; key: number }
  | { type: 'bullet'; text: string; key: number }
  | { type: 'heading'; text: string; key: number }
  | { type: 'gap'; key: number }
  | { type: 'line'; line: string; key: number };

export function RichMessageText({ content, inverse = false }: { content: string; inverse?: boolean }) {
  const tokens = useShadcnTokens();
  const lines = content.split('\n');
  const blocks: Block[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      blocks.push({ type: 'code', lines: codeLines, key: index });
    } else if (isMarkdownTableRow(line)) {
      const rows = [line];
      while (index + 1 < lines.length && isMarkdownTableRow(lines[index + 1])) {
        index += 1;
        rows.push(lines[index]);
      }
      blocks.push({ type: 'table', rows });
    } else if (!trimmed) {
      blocks.push({ type: 'gap', key: index });
    } else if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push({ type: 'heading', text: trimmed.replace(/^#{1,3}\s+/, ''), key: index });
    } else if (/^[-*]\s+/.test(trimmed)) {
      blocks.push({ type: 'bullet', text: trimmed.replace(/^[-*]\s+/, ''), key: index });
    } else {
      blocks.push({ type: 'line', line, key: index });
    }
  }

  const textColor = inverse ? tokens.primaryForeground : tokens.foreground;

  return (
    <View style={{ gap: 4 }}>
      {blocks.map((block, index) => {
        if (block.type === 'table') {
          return <MessageTable key={`table-${index}`} rows={block.rows} inverse={inverse} />;
        }
        if (block.type === 'gap') {
          return <View key={`gap-${block.key}-${index}`} style={{ height: 4 }} />;
        }
        if (block.type === 'heading') {
          return (
            <Text
              key={`heading-${block.key}`}
              style={{ fontFamily: font.semibold, fontSize: 14.5, lineHeight: 20, color: textColor, marginTop: 2 }}
            >
              {block.text}
            </Text>
          );
        }
        if (block.type === 'bullet') {
          return (
            <View key={`bullet-${block.key}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 2 }}>
              <Text style={{ fontFamily: font.semibold, fontSize: 13.5, lineHeight: 20, color: inverse ? textColor : tokens.mutedForeground }}>
                •
              </Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <InlineText line={block.text} inverse={inverse} />
              </View>
            </View>
          );
        }
        if (block.type === 'code') {
          return (
            <View
              key={`code-${block.key}`}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: tokens.radius.sm,
                backgroundColor: tokens.muted,
                borderWidth: 1,
                borderColor: tokens.border,
              }}
            >
              <Text style={[{ fontFamily: MONO_FONT, fontSize: 12, lineHeight: 17, color: tokens.foreground }, webTextWrapStyle]}>
                {block.lines.join('\n')}
              </Text>
            </View>
          );
        }
        return <InlineText key={`${block.line}-${block.key}`} line={block.line} inverse={inverse} />;
      })}
    </View>
  );
}
