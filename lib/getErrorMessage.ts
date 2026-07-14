import { ApiResponse } from "@/types";
import { AxiosResponse } from "axios";

export const getErrorMessage = (
  res: PromiseSettledResult<AxiosResponse<ApiResponse<any>>>,
): string | null => {
  if (res.status === "rejected") {
    const axiosError = res.reason;
    // Pull error message from server JSON payload if available, else use network message
    return (
      axiosError?.response?.data?.message ||
      axiosError?.message ||
      "Network Error"
    );
  }

  // Fallback if backend sends status 200 but success payload is false
  if (res.status === "fulfilled" && !res.value.data?.success) {
    return res.value.data.message || "Operation failed";
  }

  return null;
};
