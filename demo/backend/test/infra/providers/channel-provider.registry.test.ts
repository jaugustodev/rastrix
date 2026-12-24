import { describe, it, expect } from "vitest";
import { ProviderNotFoundError } from "../../../src/domain/notification/notification.errors.ts";
import type { NotificationProvider } from "../../../src/application/contracts/notification/notification-provider.ts";
import type { NotificationProviderRegistry } from "../../../src/application/contracts/notification/notification-provider-registry.ts";
import { ChannelProviderRegistry } from "../../../src/infra/providers/channel-provider.registry.ts";

const emailProvider: NotificationProvider = { channel: "email", send: async () => ({ outcome: "sent", provider: "fake-email" }) };
const smsProvider: NotificationProvider = { channel: "sms", send: async () => ({ outcome: "sent", provider: "fake-sms" }) };

describe("ChannelProviderRegistry", () => {
  it("returns the provider registered for the channel", () => {
    const registry: NotificationProviderRegistry = new ChannelProviderRegistry([emailProvider, smsProvider]);

    expect(registry.get("email")).toBe(emailProvider);
    expect(registry.get("sms")).toBe(smsProvider);
  });

  it("throws ProviderNotFoundError when no provider handles the channel", () => {
    const registry = new ChannelProviderRegistry([emailProvider]);

    expect(() => registry.get("sms")).toThrow(ProviderNotFoundError);
    expect(() => registry.get("sms")).toThrow('No provider registered for channel "sms"');
  });

  it("rejects two providers for the same channel", () => {
    const anotherEmailProvider: NotificationProvider = {
      channel: "email",
      send: async () => ({ outcome: "sent", provider: "another-email" }),
    };

    expect(() => new ChannelProviderRegistry([emailProvider, anotherEmailProvider])).toThrow(
      'Duplicate provider for channel "email"',
    );
  });
});
