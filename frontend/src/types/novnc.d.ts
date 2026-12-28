declare module '@novnc/novnc' {
  export interface RFBOptions {
    credentials?: { password?: string; username?: string; target?: string };
    shared?: boolean;
    wsProtocols?: string[];
  }

  export default class RFB {
    constructor(target: HTMLElement, url: string, options?: RFBOptions);
    scaleViewport: boolean;
    resizeSession: boolean;
    viewOnly: boolean;
    clipViewport: boolean;
    addEventListener(type: 'connect' | 'disconnect' | 'securityfailure' | 'credentialsrequired', listener: (ev: Event) => void): void;
    removeEventListener(type: 'connect' | 'disconnect' | 'securityfailure' | 'credentialsrequired', listener: (ev: Event) => void): void;
    disconnect(): void;
  }
}
