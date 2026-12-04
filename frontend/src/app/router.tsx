import {
  createBrowserRouter,
  Navigate,
} from "react-router-dom";

import AppLayout from "@/components/layout/AppLayout";

import Overview from "@/pages/Overview";
import CallMonitor from "@/pages/CallMonitor";
import Claims from "@/pages/Claims";
import CallHistory from "@/pages/CallHistory";
import Analytics from "@/pages/Analytics";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,

    children: [
      {
        index: true,
        element: <Overview />,
      },

      {
        path: "calls/live",
        element: <CallMonitor />,
      },

      {
        path: "calls/history",
        element: <CallHistory />,
      },

      {
        path: "claims",
        element: <Claims />,
      },

      {
        path: "analytics",
        element: <Analytics />,
      },

      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);