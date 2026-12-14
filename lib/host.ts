import axios from "axios";

export const hostHttp = axios.create({
  timeout: 10_000,
});
