import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Alert, Box, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { calculateDoorHistory, DOOR_BUCKET_MS, DOOR_BUCKETS, DoorHistoryStatus, parseDoorRecords } from './doorHistory';

type Summary = ReturnType<typeof calculateDoorHistory>;

const duration = (milliseconds: number) => {
  const seconds = Math.round(milliseconds / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h} h ${m} min ${s} s` : m ? `${m} min ${s} s` : `${s} s`;
};

export const DoorStatistics: React.FC<{ cavaId: string }> = ({ cavaId }) => {
  const { t, i18n } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const params = { cava: cavaId };
        const options = { responseType: 'text' as const, signal: controller.signal };
        const old = await axios.get<string>('/rest/door-history', { ...options, params: { ...params, part: 'old' } });
        const current = await axios.get<string>('/rest/door-history', { ...options, params: { ...params, part: 'current' } });
        const status = await axios.get<DoorHistoryStatus>('/rest/door-history/status', { params, signal: controller.signal });
        if (!Number.isFinite(status.data.now_ms) || typeof status.data.live !== 'boolean') {
          throw new Error('Invalid door history status');
        }
        setSummary(calculateDoorHistory(parseDoorRecords([old.data, current.data]), status.data));
        setLive(status.data.live);
        setError(false);
      } catch (e) {
        if (!controller.signal.aborted) {
          console.error('Error fetching door history:', e);
          setSummary(null);
          setLive(false);
          setError(true);
        }
      } finally {
        if (!controller.signal.aborted) {timer = setTimeout(load, 10000);}
      }
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [cavaId]);

  useEffect(() => {
    if (!summary || !canvas.current) {return;}
    const context = canvas.current.getContext('2d');
    if (!context) {return;}
    if (timeline.current && !scrolled.current) {
      timeline.current.scrollLeft = timeline.current.scrollWidth;
      scrolled.current = true;
    }
    for (let i = 0; i < DOOR_BUCKETS; i++) {
      const known = Math.min(1, summary.known[i] / DOOR_BUCKET_MS);
      const opened = Math.min(1, summary.open[i] / DOOR_BUCKET_MS);
      context.fillStyle = '#9e9e9e';
      context.fillRect(i, 0, 1, 50);
      context.fillStyle = '#4caf50';
      context.fillRect(i, 50 * (1 - known), 1, 50 * known);
      context.fillStyle = '#ed6c02';
      context.fillRect(i, 50 * (1 - opened), 1, 50 * opened);
    }
  }, [summary]);

  const formatDate = (timestamp: number) => new Date(timestamp).toLocaleString(i18n.language);
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="subtitle1" fontWeight={700}>{t('doorStats.title')}</Typography>
      {error && <Alert severity="error" sx={{ mt: 1 }}>{t('doorStats.error')}</Alert>}
      {!summary && !error && <CircularProgress size={24} sx={{ mt: 2 }} />}
      {summary && (
        <Paper variant="outlined" sx={{ p: 2, mt: 1 }}>
          {!live && <Alert severity="warning" sx={{ mb: 1 }}>{t('doorStats.offline')}</Alert>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
            <Box><Typography variant="caption">{t('doorStats.openTotal')}</Typography>
              <Typography fontWeight={700}>{summary.knownMs ? duration(summary.openMs) : '—'}</Typography>
            </Box>
            <Box><Typography variant="caption">{t('doorStats.coverage')}</Typography>
              <Typography fontWeight={700}>{(summary.knownMs / 864000).toFixed(1)}%</Typography>
            </Box>
            <Box><Typography variant="caption">{t('doorStats.average')}</Typography>
              <Typography fontWeight={700}>{summary.averageAttentionMs === null ? '—' : duration(summary.averageAttentionMs)}</Typography>
            </Box>
          </Stack>
          <Typography variant="body2">
            {t('doorStats.counts', { warnings: summary.warnings, attended: summary.attendedCount,
              unattended: summary.unattended, pending: summary.pending, incomplete: summary.incomplete })}
          </Typography>
          <Box ref={timeline} sx={{ overflowX: 'auto', mt: 2 }}>
            <Box sx={{ width: DOOR_BUCKETS }}>
              <canvas
                ref={canvas}
                width={DOOR_BUCKETS}
                height={50}
                aria-label={t('doorStats.timeline')}
                style={{ width: DOOR_BUCKETS, height: 50, display: 'block', touchAction: 'pan-x' }}
                onPointerMove={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  setHover(Math.max(0, Math.min(DOOR_BUCKETS - 1, Math.floor(event.clientX - rect.left))));
                }}
                onPointerDown={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  setHover(Math.max(0, Math.min(DOOR_BUCKETS - 1, Math.floor(event.clientX - rect.left))));
                }}
              />
              <Stack direction="row" justifyContent="space-between">
                {[0, 6, 12, 18, 24].map((hours) => (
                  <Typography key={hours} variant="caption">{formatDate(summary.start + hours * 3600000)}</Typography>
                ))}
              </Stack>
            </Box>
          </Box>
          <Typography variant="caption" display="block">{t('doorStats.legend')}</Typography>
          {hover !== null && <Typography variant="caption" display="block">
            {formatDate(summary.start + hover * DOOR_BUCKET_MS)} — {t('doorStats.bucket', {
              open: (summary.open[hover] / 1000).toFixed(1),
              known: (summary.known[hover] / 1000).toFixed(1),
            })}
                             </Typography>}
          {summary.markers.length > 0 && <Box sx={{ mt: 1 }}>
            <Typography variant="caption" fontWeight={700}>{t('doorStats.recentEvents')}</Typography>
            {summary.markers.map((event, index) => (<Typography variant="caption" display="block" key={`${event.timestamp}-${index}`}>
              {formatDate(event.timestamp)} — {t(event.type === 3 ? 'doorStats.warning' : 'doorStats.attention')}
                                                    </Typography>))}
                                         </Box>}
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
            {t('doorStats.note')}
          </Typography>
        </Paper>
      )}
    </Box>
  );
};
