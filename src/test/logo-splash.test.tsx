import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LogoSplash } from "@/components/logo-splash";

describe("Logo splash playback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("keeps the page blocked until the video ends, then releases it after the fade", () => {
    const { container } = render(<LogoSplash><button>Homepage</button></LogoSplash>);
    const video = container.querySelector("video");
    if (!video) throw new Error("Missing splash video");
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(screen.getByRole("button", { hidden: true }).parentElement).toHaveAttribute("inert");
    fireEvent.playing(video);
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("status")).toBeInTheDocument();
    fireEvent.ended(video);
    act(() => vi.advanceTimersByTime(450));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button").parentElement).not.toHaveAttribute("inert");
  });

  it("shows the original static logo on video failure and does not trap visitors", () => {
    const { container } = render(<LogoSplash><button>Homepage</button></LogoSplash>);
    const video = container.querySelector("video");
    if (!video) throw new Error("Missing splash video");
    fireEvent.error(video);
    expect(screen.getByAltText("BEST29")).toBeVisible();
    act(() => vi.advanceTimersByTime(1200));
    act(() => vi.advanceTimersByTime(450));
    expect(screen.getByRole("button")).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("falls back when autoplay is refused", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(new Error("Autoplay blocked"));
    render(<LogoSplash>Homepage</LogoSplash>);
    await act(async () => { await Promise.resolve(); });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1200));
    act(() => vi.advanceTimersByTime(450));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("bounds a stalled video with a fallback", () => {
    const { container } = render(<LogoSplash>Homepage</LogoSplash>);
    const video = container.querySelector("video");
    if (!video) throw new Error("Missing splash video");
    fireEvent.playing(video);
    act(() => vi.advanceTimersByTime(12000));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1200));
    act(() => vi.advanceTimersByTime(450));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});