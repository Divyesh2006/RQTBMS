import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NetworkStatus } from './NetworkStatus';

describe('NetworkStatus Component', () => {
    it('renders online status correctly', () => {
        const queryClient = new QueryClient({
            defaultOptions: {
                queries: { retry: false },
            },
        });

        render(
            <QueryClientProvider client={queryClient}>
                <NetworkStatus />
            </QueryClientProvider>
        );

        expect(screen.getByText(/secure|syncing|offline/i)).toBeInTheDocument();
    });
});
