import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/AppLayout";
import Dashboard from "@/pages/Dashboard";
import Routes from "@/pages/Routes";
import MarketPulse from "@/pages/MarketPulse";
import Scenarios from "@/pages/Scenarios";
import Advisor from "@/pages/Advisor";
import Weather from "@/pages/Weather";
import History from "@/pages/History";
import Optimizer from "@/pages/Optimizer";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function Router() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/routes" component={Routes} />
        <Route path="/market" component={MarketPulse} />
        <Route path="/scenarios" component={Scenarios} />
        <Route path="/optimizer" component={Optimizer} />
        <Route path="/weather" component={Weather} />
        <Route path="/history" component={History} />
        <Route path="/advisor" component={Advisor} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
