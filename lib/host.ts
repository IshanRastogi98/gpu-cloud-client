import axios from "axios";

if (!process.env.AGENT_SECRET) {
  throw new Error("AGENT_SECRET is not set in environment variables");
}

export const hostHttp = axios.create({
  headers: {
    Authorization: `Bearer ${process.env.AGENT_SECRET}`,
  },
});
