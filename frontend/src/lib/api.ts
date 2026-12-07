import type { AuthResponse, Note, User } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const TOKEN_KEY = "noteforge_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (Array.isArray(data?.message)) {
        message = data.message.join(", ");
      } else if (typeof data?.message === "string") {
        message = data.message;
      }
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  register(data: { name: string; email: string; password: string }) {
    return request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  login(data: { email: string; password: string }) {
    return request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  me() {
    return request<User>("/api/auth/me");
  },

  listNotes(params?: { q?: string; tag?: string }) {
    const search = new URLSearchParams();
    if (params?.q) search.set("q", params.q);
    if (params?.tag) search.set("tag", params.tag);
    const qs = search.toString();
    return request<Note[]>(`/api/notes${qs ? `?${qs}` : ""}`);
  },

  createNote(data: { title?: string; rawContent: string; autoFormat?: boolean }) {
    return request<Note>("/api/notes", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  updateNote(
    id: string,
    data: { title?: string; rawContent?: string; autoFormat?: boolean },
  ) {
    return request<Note>(`/api/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  deleteNote(id: string) {
    return request<{ deleted: boolean; id: string }>(`/api/notes/${id}`, {
      method: "DELETE",
    });
  },
};

