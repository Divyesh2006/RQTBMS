import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import NetworkStatus from './NetworkStatus';

describe('NetworkStatus Component', () => {
    it('renders online status correctly', () => {
        render(<NetworkStatus />);
        // Check if component renders without crashing
        expect(screen.getByRole('status')).toBeDefined();
    });
});
