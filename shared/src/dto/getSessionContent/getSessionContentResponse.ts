import type { SessionResponse } from "../getSession/getSessionResponse";
import type { ContentResponse } from "../getContent/getContentResponse";
import { GetContentResponse } from "../getContent/getContentResponse";
import { GetSessionResponse } from "../getSession/getSessionResponse";

export interface SessionContentResponse {
  session: SessionResponse;
  content: ContentResponse;
}

export class GetSessionContentResponse implements SessionContentResponse {
  session!: SessionResponse;
  content!: ContentResponse;

  static from(entity: {
    session: Parameters<typeof GetSessionResponse.from>[0];
    content: Parameters<typeof GetContentResponse.from>[0];
  }): GetSessionContentResponse {
    return {
      session: GetSessionResponse.from(entity.session),
      content: GetContentResponse.from(entity.content),
    };
  }
}
