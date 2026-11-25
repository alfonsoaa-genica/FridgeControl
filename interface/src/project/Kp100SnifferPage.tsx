import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import SensorsIcon from '@mui/icons-material/Sensors';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import PauseIcon from '@mui/icons-material/Pause';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import DownloadIcon from '@mui/icons-material/Download';
import { AXIOS } from '../api/endpoints';
import { useLayoutTitle } from '../components';

interface SnifferStatus {
  active: boolean;
  baud: number;
  gap_ms: number;
  frames_captured: number;
  bytes_captured: number;
  bus?: string;
  board?: string;
}

interface SnifferFrame {
  seq: number;
  ts: number;
  delta_ms: number;
  len: number;
  hex: string;
  bytes: number[];
  overflow: boolean;
  receivedAt: string;
  changedIndices: number[];
  hasChanges: boolean;
}

const MAX_FRAMES = 600;

const bytesToAscii = (bytes: number[]): string =>
  bytes.map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.')).join('');

export const Kp100SnifferPage: React.FC = () => {
  useLayoutTitle('Sniffer RS-485 (KP-100)');

  const [status, setStatus] = useState<SnifferStatus>({
    active: false,
    baud: 9600,
    gap_ms: 5,
    frames_captured: 0,
    bytes_captured: 0
  });
  const [baud, setBaud] = useState<number>(9600);
  const [gapMs, setGapMs] = useState<number>(5);
  const [busy, setBusy] = useState<boolean>(false);
  const [wsState, setWsState] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');

  const [frames, setFrames] = useState<SnifferFrame[]>([]);
  const [paused, setPaused] = useState<boolean>(false);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [onlyChanges, setOnlyChanges] = useState<boolean>(false);
  const [lenFilter, setLenFilter] = useState<string>('');

  const pausedRef = useRef<boolean>(false);
  const lastByLenRef = useRef<Map<number, number[]>>(new Map());
  const tableEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const fetchStatus = async () => {
    try {
      const res = await AXIOS.get<SnifferStatus>('/sniffer/status');
      if (res.data) {
        setStatus(res.data);
        setBaud(res.data.baud || 9600);
        setGapMs(res.data.gap_ms || 5);
      }
    } catch {
      // Ignorar si aún no responde
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  // Conexión WebSocket dedicada /ws/rs485-sniffer
  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws/rs485-sniffer`;
      setWsState('connecting');
      socket = new WebSocket(url);

      socket.onopen = () => {
        if (!disposed) setWsState('connected');
      };

      socket.onclose = () => {
        if (!disposed) {
          setWsState('disconnected');
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };

      socket.onerror = () => {
        if (!disposed) setWsState('disconnected');
      };

      socket.onmessage = (evt) => {
        if (pausedRef.current) return;
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type !== 'SNIFFER_FRAME') return;

          const bytes: number[] = Array.isArray(msg.bytes) ? msg.bytes : [];
          const prevBytes = lastByLenRef.current.get(bytes.length);
          const changedIndices: number[] = [];
          if (prevBytes) {
            for (let i = 0; i < bytes.length; i++) {
              if (bytes[i] !== prevBytes[i]) changedIndices.push(i);
            }
          }
          lastByLenRef.current.set(bytes.length, bytes);

          const entry: SnifferFrame = {
            seq: Number(msg.seq || 0),
            ts: Number(msg.ts || 0),
            delta_ms: Number(msg.delta_ms || 0),
            len: Number(msg.len || bytes.length),
            hex: String(msg.hex || ''),
            bytes,
            overflow: Boolean(msg.overflow),
            receivedAt: new Date().toLocaleTimeString('es-VE', { hour12: false }),
            changedIndices,
            hasChanges: prevBytes ? changedIndices.length > 0 : true
          };

          setFrames((prev) => {
            const next = [...prev, entry];
            return next.length > MAX_FRAMES ? next.slice(next.length - MAX_FRAMES) : next;
          });
          setStatus((s) => ({
            ...s,
            frames_captured: s.frames_captured + 1,
            bytes_captured: s.bytes_captured + entry.len
          }));
        } catch {
          // Ignorar mensaje malformado
        }
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (socket) socket.close();
    };
  }, []);

  useEffect(() => {
    if (autoScroll && !paused) {
      tableEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [frames, autoScroll, paused]);

  const handleToggleSniffer = async (enable: boolean) => {
    setBusy(true);
    try {
      const res = await AXIOS.post<SnifferStatus>('/sniffer/config', {
        active: enable,
        baud,
        gap_ms: gapMs
      });
      if (res.data) setStatus(res.data);
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setFrames([]);
    lastByLenRef.current.clear();
    try {
      await AXIOS.post('/sniffer/reset');
      setStatus((s) => ({ ...s, frames_captured: 0, bytes_captured: 0 }));
    } catch {
      // Ignorar
    }
  };

  const visibleFrames = useMemo(() => {
    const targetLen = lenFilter.trim() ? Number(lenFilter.trim()) : null;
    return frames.filter((f) => {
      if (onlyChanges && !f.hasChanges) return false;
      if (targetLen !== null && Number.isFinite(targetLen) && f.len !== targetLen) return false;
      return true;
    });
  }, [frames, onlyChanges, lenFilter]);

  const exportFile = (format: 'json' | 'csv') => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    let content = '';
    let mime = 'application/json';
    if (format === 'json') {
      content = JSON.stringify(
        {
          captured_at: new Date().toISOString(),
          baud: status.baud,
          gap_ms: status.gap_ms,
          total_frames: frames.length,
          frames: frames.map((f) => ({
            seq: f.seq,
            ts_ms: f.ts,
            delta_ms: f.delta_ms,
            len: f.len,
            hex: f.hex,
            bytes: f.bytes,
            changed_indices: f.changedIndices,
            overflow: f.overflow
          }))
        },
        null,
        2
      );
    } else {
      mime = 'text/csv;charset=utf-8';
      const header = 'seq,hora,ts_ms,delta_ms,len,hex,ascii,changed_bytes\n';
      const rows = frames
        .map(
          (f) =>
            `${f.seq},"${f.receivedAt}",${f.ts},${f.delta_ms},${f.len},"${f.hex}","${bytesToAscii(f.bytes).replace(/"/g, '""')}","${f.changedIndices.join(' ')}"`
        )
        .join('\n');
      content = header + rows;
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kp100_rs485_sniffer_${stamp}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box sx={{ p: 2 }}>
      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5} mb={1.5}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <SensorsIcon color={status.active ? 'success' : 'action'} />
              <Box>
                <Typography variant="h6" fontWeight={800}>
                  Sniffer Pasivo RS-485 — Diagnóstico KP-100 ↔ Tarjeta T-490-0
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Puerto 1 RS-485 en modo recepción pura (CERO TX) · Delimitación de tramas por silencio inter-trama
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Chip
                size="small"
                label={status.active ? 'ESCUCHA PASIVA ACTIVA (CERO TX)' : 'SNIFFER INACTIVO (MODO NORMAL)'}
                color={status.active ? 'success' : 'default'}
                sx={{ fontWeight: 800 }}
              />
              <Chip
                size="small"
                variant="outlined"
                label={`WS: ${wsState.toUpperCase()}`}
                color={wsState === 'connected' ? 'success' : wsState === 'connecting' ? 'warning' : 'error'}
              />
              <Chip size="small" variant="outlined" label={`Tramas: ${status.frames_captured} · Bytes: ${status.bytes_captured}`} />
            </Stack>
          </Stack>

          <Alert severity="info" sx={{ mb: 2, py: 0.5 }}>
            Conectar en paralelo sobre los bornes <strong>25 (Tr+)</strong> y <strong>26 (Tr-)</strong> del bus interno KP-100 ↔ T-490-0 sin resistencia de terminación adicional de 120 Ω. Al activar el sniffer se suspende automáticamente el sondeo de FridgeIO para garantizar <strong>cero transmisión</strong>.
          </Alert>

          <Grid container spacing={1.5} alignItems="center">
            <Grid size={{ xs: 6, sm: 2.5 }}>
              <FormControl fullWidth size="small" disabled={status.active || busy}>
                <InputLabel id="sniffer-baud-label">Baudios (8N1)</InputLabel>
                <Select
                  labelId="sniffer-baud-label"
                  label="Baudios (8N1)"
                  value={String(baud)}
                  onChange={(e: SelectChangeEvent) => setBaud(Number(e.target.value))}
                >
                  <MenuItem value="4800">4800 bps</MenuItem>
                  <MenuItem value="9600">9600 bps (KP-100)</MenuItem>
                  <MenuItem value="19200">19200 bps</MenuItem>
                  <MenuItem value="38400">38400 bps</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 6, sm: 2.5 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Silencio Trama (ms)"
                value={gapMs}
                disabled={status.active || busy}
                onChange={(e) => setGapMs(Math.max(2, Math.min(100, Number(e.target.value) || 5)))}
                inputProps={{ min: 2, max: 100 }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 7 }}>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {!status.active ? (
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<PlayArrowIcon />}
                    disabled={busy}
                    onClick={() => handleToggleSniffer(true)}
                  >
                    Activar Escucha Pasiva
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    color="error"
                    startIcon={<StopIcon />}
                    disabled={busy}
                    onClick={() => handleToggleSniffer(false)}
                  >
                    Detener y Volver a Normal
                  </Button>
                )}

                <Button
                  variant="outlined"
                  color={paused ? 'warning' : 'primary'}
                  startIcon={paused ? <PlayArrowIcon /> : <PauseIcon />}
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? 'Reanudar Vista' : 'Pausar (Freeze)'}
                </Button>

                <Button variant="outlined" color="inherit" startIcon={<DeleteSweepIcon />} onClick={handleClear}>
                  Limpiar
                </Button>

                <Button
                  variant="outlined"
                  startIcon={<DownloadIcon />}
                  disabled={frames.length === 0}
                  onClick={() => exportFile('json')}
                >
                  JSON
                </Button>

                <Button
                  variant="outlined"
                  startIcon={<DownloadIcon />}
                  disabled={frames.length === 0}
                  onClick={() => exportFile('csv')}
                >
                  CSV
                </Button>
              </Stack>
            </Grid>
          </Grid>

          <Divider sx={{ my: 1.5 }} />

          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap>
            <FormControlLabel
              control={<Switch size="small" checked={onlyChanges} onChange={(e) => setOnlyChanges(e.target.checked)} />}
              label={<Typography variant="body2">Solo tramas con cambios (Byte Diff)</Typography>}
            />
            <FormControlLabel
              control={<Switch size="small" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />}
              label={<Typography variant="body2">Auto-scroll</Typography>}
            />
            <TextField
              size="small"
              label="Filtrar Len (bytes)"
              placeholder="Ej: 8"
              value={lenFilter}
              onChange={(e) => setLenFilter(e.target.value)}
              sx={{ width: 150 }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
              Mostrando {visibleFrames.length} de {frames.length} tramas en memoria ·{' '}
              <Box component="span" sx={{ px: 0.6, py: 0.1, borderRadius: 0.5, bgcolor: 'warning.main', color: '#000', fontWeight: 800 }}>
                BYTE
              </Box>{' '}
              = cambió respecto a la trama anterior de igual longitud
            </Typography>
          </Stack>
        </CardContent>
      </Card>

      <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 520 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 800, width: 64 }}>#Seq</TableCell>
              <TableCell sx={{ fontWeight: 800, width: 92 }}>Hora</TableCell>
              <TableCell sx={{ fontWeight: 800, width: 92 }} align="right">Delta (ms)</TableCell>
              <TableCell sx={{ fontWeight: 800, width: 64 }} align="right">Len</TableCell>
              <TableCell sx={{ fontWeight: 800 }}>Trama HEX (Resaltado Diferencial / Byte Diff)</TableCell>
              <TableCell sx={{ fontWeight: 800, width: 180 }}>ASCII</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleFrames.map((f) => {
              const changedSet = new Set(f.changedIndices);
              return (
                <TableRow key={f.seq} hover>
                  <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{f.seq}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{f.receivedAt}</TableCell>
                  <TableCell align="right" sx={{ fontFamily: 'monospace' }}>
                    <Chip
                      size="small"
                      label={`+${f.delta_ms} ms`}
                      color={f.delta_ms >= 50 ? 'info' : 'default'}
                      variant={f.delta_ms >= 50 ? 'filled' : 'outlined'}
                      sx={{ height: 20, fontSize: '0.72rem', fontFamily: 'monospace' }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                    {f.len}
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.82rem', lineHeight: 1.7 }}>
                    {f.bytes.map((b, idx) => {
                      const hexByte = b.toString(16).toUpperCase().padStart(2, '0');
                      const isChanged = changedSet.has(idx);
                      return (
                        <Box
                          key={idx}
                          component="span"
                          sx={{
                            display: 'inline-block',
                            mr: 0.5,
                            px: isChanged ? 0.45 : 0.15,
                            borderRadius: 0.5,
                            bgcolor: isChanged ? 'warning.main' : 'transparent',
                            color: isChanged ? '#000' : 'text.primary',
                            fontWeight: isChanged ? 800 : 500
                          }}
                        >
                          {hexByte}
                        </Box>
                      );
                    })}
                    {f.overflow && (
                      <Chip size="small" label="OVERFLOW" color="error" sx={{ ml: 1, height: 18, fontSize: '0.68rem' }} />
                    )}
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.78rem', color: 'text.secondary' }}>
                    {bytesToAscii(f.bytes)}
                  </TableCell>
                </TableRow>
              );
            })}
            {visibleFrames.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                  {status.active
                    ? 'Escuchando en modo pasivo sobre Puerto 1 RS-485… esperando tramas entre KP-100 y T-490-0.'
                    : 'Pulsa "Activar Escucha Pasiva" para comenzar a capturar tramas crudas en el Puerto 1 RS-485.'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <div ref={tableEndRef} />
      </TableContainer>
    </Box>
  );
};
