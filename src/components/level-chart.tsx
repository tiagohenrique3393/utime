import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { evo } from '@/components/evolution-palette';
import { LevelBadge } from '@/components/level-badge';
import { fonts } from '@/constants/theme';
import { chartTicks, fullDate, levelChart, type LevelRecord } from '@/lib/evolution-data';
import { levelLabel, levelName } from '@/lib/xp-rules';

const LABELS = 88;
const EDGE = 16;

export function LevelChart({ levels, today, onSelect }: { levels: readonly LevelRecord[]; today: string; onSelect: (record: LevelRecord) => void }) {
  const [width, setWidth] = useState(0);
  const plot = Math.max(0, width - LABELS - EDGE);
  const top = Math.min(10, levels.reduce<number>((max, item) => Math.max(max, item.level), 1) + 1);
  const step = top > 7 ? 32 : 38;
  const height = Math.max(76, (top - 1) * step);
  const chart = plot > 0 ? levelChart(levels, today, plot, height) : null;
  const mark = 28;
  const summary = levels.map((item) => `${levelLabel(item.level)} em ${fullDate(item.reachedOn)}`).join('; ');
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ minHeight: height + 60 }}>
      <Text style={styles.alternative}>{`Gráfico do nível mais alto alcançado. ${summary}.`}</Text>
      {chart ? (
        <View style={{ height: height + 58, paddingTop: EDGE }}>
          {chart.rows.map((row) => (
            <Text key={row.level} aria-hidden numberOfLines={1} style={[styles.rowLabel, { top: EDGE + row.y - 8 }]}>
              {levelName(row.level)}
            </Text>
          ))}
          <View style={{ position: 'absolute', left: LABELS, top: EDGE, width: plot, height }}>
            <View aria-hidden>
              <Svg width={plot} height={height + 2} viewBox={`0 -1 ${plot} ${height + 2}`}>
                <Defs>
                  <LinearGradient id="level-area" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={evo.green} stopOpacity={0.3} />
                    <Stop offset="1" stopColor={evo.green} stopOpacity={0.02} />
                  </LinearGradient>
                </Defs>
                {chart.rows.map((row) => (
                  <Line key={row.level} x1={0} x2={plot} y1={row.y} y2={row.y} stroke={evo.gold} strokeOpacity={0.2} strokeDasharray="2 5" />
                ))}
                <Path d={chart.area} fill="url(#level-area)" />
                <Path d={chart.line} fill="none" stroke={evo.green} strokeWidth={2} strokeLinejoin="round" />
              </Svg>
            </View>
            {chart.points.map((point) => (
              <Pressable
                key={point.level}
                accessibilityRole="button"
                accessibilityLabel={`${levelLabel(point.level)}, alcançado em ${fullDate(point.reachedOn)}`}
                hitSlop={{ left: 8, right: 8, top: 2, bottom: 2 }}
                onPress={() => onSelect(point)}
                style={[styles.mark, { width: mark, height: mark, left: point.x - mark / 2, top: point.y - mark / 2 }]}>
                <LevelBadge level={point.level} size={mark - 2} decorative />
              </Pressable>
            ))}
          </View>
          <View aria-hidden style={{ position: 'absolute', left: LABELS, top: EDGE + height + 22, width: plot, height: 18 }}>
            {chart.start === today ? null : <Text style={[styles.tick, styles.tickStart]}>Início</Text>}
            {chartTicks(chart.points, plot, 52).map((tick) => (
              <Text key={tick.label} style={[styles.tick, { left: tick.x - 26 }]}>
                {tick.label}
              </Text>
            ))}
            <Text style={[styles.tick, styles.tickEnd]}>Hoje</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  alternative: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  rowLabel: { position: 'absolute', left: 0, width: LABELS - 18, color: evo.muted, fontFamily: fonts.display, fontSize: 13, lineHeight: 16 },
  mark: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#080808' },
  tick: { position: 'absolute', width: 52, textAlign: 'center', color: evo.muted, fontFamily: fonts.text, fontSize: 11, lineHeight: 16 },
  tickStart: { left: -14, textAlign: 'left' },
  tickEnd: { right: -EDGE, textAlign: 'right' },
});
