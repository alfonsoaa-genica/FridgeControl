import { AxiosPromise } from 'axios';

import { SystemStatus } from '../types';
import { AXIOS, FileUploadConfig, uploadFile } from './endpoints';

export function readSystemStatus(timeout?: number): AxiosPromise<SystemStatus> {
  return AXIOS.get('/systemStatus', { timeout });
}

export function restart(): AxiosPromise<void> {
  return AXIOS.post('/restart');
}

export function factoryReset(): AxiosPromise<void> {
  return AXIOS.post('/factoryReset');
}

export const uploadFirmware = (file: File, config?: FileUploadConfig): AxiosPromise<void> => (
  uploadFile('/uploadFirmware', file, config)
);

export const uploadFS = (file: File, config?: FileUploadConfig): AxiosPromise<void> => (
  uploadFile('/uploadFS', file, config)
);
