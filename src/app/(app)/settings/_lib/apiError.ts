/** Shape of errors thrown by the API client (axios-style) as read by the settings pages. */
export type ApiError = {
  message?: string;
  response?: { data?: { message?: string } };
};
