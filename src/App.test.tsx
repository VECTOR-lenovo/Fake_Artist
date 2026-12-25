import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App UI Smoke & Navigation Tests', () => {
  it('renders the FAKE ARTIST landing page, How to Play section, and sound mute toggle', () => {
    render(<App />);

    expect(screen.getByTestId('landing-create-btn')).toBeInTheDocument();
    expect(screen.getByTestId('landing-join-btn')).toBeInTheDocument();
    expect(screen.getByText(/How to Play FAKE ARTIST/i)).toBeInTheDocument();

    const muteBtn = screen.getByRole('button', { name: /mute sound effects/i });
    fireEvent.click(muteBtn);
    expect(
      screen.getByRole('button', { name: /unmute sound effects/i })
    ).toBeInTheDocument();
  });

  it('navigates cleanly between Landing, Create Room, and Join Room views', async () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('landing-create-btn'));
    expect(
      await screen.findByText(/Create Private Studio Room/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    const joinBtn = await screen.findByTestId('landing-join-btn');
    fireEvent.click(joinBtn);
    expect(await screen.findByText(/Join Multiplayer Room/i)).toBeInTheDocument();
  });
});
