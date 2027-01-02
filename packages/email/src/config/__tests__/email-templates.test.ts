import { Platform } from "@packages/core/enums";
import { createElement } from "react";
import { render } from "react-email";
import { describe, expect, it } from "vitest";
import { emailConfigs } from "..";
import type { EmailTemplate } from "../../common/email-dto";

const { [Platform.Community]: cp, [Platform.Admin]: admin } = emailConfigs;
const platformUrl = "https://app.example.com";

const html = ({ component }: EmailTemplate, props: object) => render(createElement(component, props));

describe("email templates", () => {
  it.each([
    ["welcome", cp.welcomeEmail, "1 hour"],
    ["forgot password", cp.forgotPassword, "1 hour"],
    ["verify account", cp.verifyAccount, "1 hour"],
    ["admin invitation", admin.welcomeEmail, "3 days"],
    ["admin forgot password", admin.forgotPassword, "1 hour"],
  ])("%s shows the code and its lifetime, and keeps the code out of the inbox preview", async (_, template, lifetime) => {
    const output = await html(template, { name: "Amina", token: "739204" });

    expect(output).toContain("Amina");
    expect(output.match(/739204/g)).toHaveLength(1);
    expect(output).toContain(`expires in ${lifetime}`);
  });

  it("links the community invitation and escapes the community name", async () => {
    const output = await html(cp.MembersInvite, { communityName: "<b>Traders</b>", platformUrl });

    expect(output).toContain(`href="${platformUrl}"`);
    expect(output).toContain("&lt;b&gt;Traders");
    expect(output).not.toContain("<b>Traders");
  });

  it.each([
    ["member", cp.notification],
    ["admin", admin.notification],
  ])("shows the %s notification, with a button only when there is a link", async (_, template) => {
    const content = { title: "Pool slot", message: "Please confirm your slot." };

    expect(await html(template, content)).not.toContain("Open Thriftpool");
    const output = await html(template, { ...content, platformUrl });
    expect(output).toContain(content.message);
    expect(output).toContain(`href="${platformUrl}"`);
  });

  it.each([
    ["slot_owner", "approved", "Your pool slot has been approved."],
    ["slot_owner", "revoked", "Your pool slot has been revoked."],
    ["pool_owner", "approved", "Amina accepted their pool slot."],
    ["pool_owner", "rejected", "Amina rejected their pool slot."],
  ])("tells the %s that a slot is %s", async (recipientType, status, message) => {
    const output = await html(cp.PoolSlotStatus, { memberName: "Amina", poolName: "January pool", recipientType, status });

    expect(output).toContain(message);
  });
});
