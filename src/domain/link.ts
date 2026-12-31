/** The only data we keep about a link (NFR-1). */
export type Link = {
    code: string;
    longUrl: string;
    createdAt: Date;
    expiresAt: Date;
    clickCount: number;
    lastAccessedAt: Date | null;
};
