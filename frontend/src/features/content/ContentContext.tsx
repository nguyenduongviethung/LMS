import React, { createContext, useContext, useState, ReactNode } from 'react';
import { ContentResponse } from "@shared/src/dto/getContent/getContentResponse";
import { CreateContentRequest } from "@shared/src/dto/createContent/createContentRequest";
import { UpdateContentRequest } from "@shared/src/dto/updateContent/updateContentRequest";
import { asWithData, unwrapData, WithData } from '../../lib/entityTypes';
import { api } from '../../lib/axios';
import { handleApiError } from '@/lib/handleApiError';

/* ================================
   Context Type
================================ */

interface ContentContextType {
  /* ===== Contents ===== */
  contents: WithData<ContentResponse>[];

  fetchContents: (sessionId: string) => Promise<void>;
  addContent: (content: CreateContentRequest) => Promise<ContentResponse>;
  updateContent: (contentId: string, content: UpdateContentRequest) => Promise<void>;
  attachContent: (sessionId: string, contentId: string) => Promise<void>;
  detachContent: (sessionId: string, contentId: string) => Promise<void>;
  reorderContents: (sessionId: string, contentIds: string[]) => Promise<void>;
}

const ContentContext = createContext<ContentContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useContent = (): ContentContextType => {
  const ctx = useContext(ContentContext);
  if (!ctx) {
    throw new Error('useContent must be used within ContentProvider');
  }
  return ctx;
};

const convertContentDates = (content: ContentResponse): ContentResponse => ({
  ...content,
  createdAt: new Date(content.createdAt),
  updatedAt: new Date(content.updatedAt),
  deadline: content.deadline ? new Date(content.deadline) : null,
});

/* ================================
   Provider
================================ */

export const ContentProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  /* ======================
     State
  ====================== */

  const [contents, setContents] = useState<WithData<ContentResponse>[]>([]);

  /* ======================
     Contents API handlers
  ====================== */

  const fetchContents = async (sessionId: string) => {
    try {
      const res = await api.get<Array<ContentResponse | WithData<ContentResponse>>>(`/sessions/${sessionId}/contents`);
      setContents(res.data.map(content => asWithData(convertContentDates(unwrapData(content)))));
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const addContent = async (content: CreateContentRequest) => {
    try {
      const res = await api.post<ContentResponse>('/contents', content);
      return {
        ...res.data,
        createdAt: new Date(res.data.createdAt),
        updatedAt: new Date(res.data.updatedAt),
        deadline: res.data.deadline ? new Date(res.data.deadline) : null
      };
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const updateContent = async (contentId: string, contentData: UpdateContentRequest) => {
    try {
      await api.put(`/contents/${contentId}`, contentData);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const attachContent = async (sessionId: string, contentId: string) => {
    try {
      await api.post(`/session-contents/`, {
        sessionId,
        contentId,
      });
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const detachContent = async (sessionId: string, contentId: string) => {
    try {
      await api.delete(`/session-contents/${sessionId}/${contentId}`);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const reorderContents = async (sessionId: string, contentIds: string[]) => {
    try {
      await api.put(`/session-contents/${sessionId}/order`, { contentIds });
      await fetchContents(sessionId);
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: ContentContextType = {
    contents,

    fetchContents,
    addContent,
    updateContent,
    attachContent,
    detachContent,
    reorderContents,
  };

  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  );
};