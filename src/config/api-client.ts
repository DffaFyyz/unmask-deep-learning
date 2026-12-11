import axios from "axios";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL?.trim() || undefined,
  timeout: 30_000,
});

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<unknown>(error)) {
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return "The request timed out.";
    }

    if (error.response) {
      return `The server returned HTTP ${error.response.status}.`;
    }

    if (error.code === "ERR_NETWORK") {
      return "Could not reach the server.";
    }
  }

  return "The request could not be completed.";
}
