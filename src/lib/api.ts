
const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

interface ApiErrorResponse {
    message?: string;
    success?: boolean;
}

export async function apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
        },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const errorData = data as ApiErrorResponse;
        throw new Error(errorData.message || "Something went wrong.");
    }

    return data as T;
}

export interface User {
    id: string;
    email: string;
    role: "STUDENT" | "MENTOR";
    profile: {
        id: string;
        fullName: string;
        bio: string | null;
        avatarUrl: string | null;
        skills: string[];
    } | null;
}

export interface AuthResponse {
    success: boolean;
    message: string;
    user: User;
}
