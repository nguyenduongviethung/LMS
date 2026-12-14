import React, { createContext, useContext, ReactNode } from 'react';
import { FileResponse } from "@shared/src/dto/getFile/getFileResponse";
import { FileType } from '@shared/src/enums/file.enum';
import { api } from '../../lib/axios';
import { handleApiError } from '@/lib/handleApiError';

export const normalizeExternalFileUrl = (url: string): string => {
  const trimmedUrl = url.trim();
  if (/^https?:\/\//i.test(trimmedUrl)) return trimmedUrl;
  if (trimmedUrl.startsWith("//")) return `https:${trimmedUrl}`;
  return `https://${trimmedUrl}`;
};

/* ================================
   Context Type
================================ */

interface FileContextType {
  /* ===== Files ===== */

  addFile: (file: File) => Promise<FileResponse>;
  addLink: (link: { name: string, url: string }) => Promise<FileResponse>;
  openFile: (file: FileResponse) => void;
}

const FileContext = createContext<FileContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useFile = (): FileContextType => {
  const ctx = useContext(FileContext);
  if (!ctx) {
    throw new Error('useFile must be used within FileProvider');
  }
  return ctx;
};

/* ================================
   Provider
================================ */

export const FileProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  /* ======================
     Contents API handlers
  ====================== */

  const addFile = async (file: File): Promise<FileResponse> => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<FileResponse>('/files/upload', formData);
      return {
        ...res.data,
        uploadedAt: new Date(res.data.uploadedAt)
      };
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  }

  const addLink = async (link: { name: string, url: string }) => {
    try {
      const res = await api.post<FileResponse>('/files/link', {
        filename: link.name,
        url: normalizeExternalFileUrl(link.url),
      });
      return {
        ...res.data,
        uploadedAt: new Date(res.data.uploadedAt)
      };
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };


  const openFile = async (file: FileResponse) => {
    try {
      if (file.filetype === FileType.FILE) {
        const res = await api.get(
          `/files/${file.fileId}/download`,
          {
            responseType: 'blob',
          }
        );

        const url = URL.createObjectURL(res.data);

        const a = document.createElement('a');
        a.href = url;
        a.download = file.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      if (file.filetype === FileType.LINK && file.url) {
        window.open(normalizeExternalFileUrl(file.url), '_blank', 'noopener,noreferrer');
        return;
      }
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: FileContextType = {
    addFile,
    addLink,
    openFile,
  };

  return (
    <FileContext.Provider value={value}>
      {children}
    </FileContext.Provider>
  );
};