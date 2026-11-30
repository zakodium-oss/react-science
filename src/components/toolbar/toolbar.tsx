import type {
  ButtonGroupProps,
  Intent,
  PopoverNextProps,
  TooltipProps,
} from '@blueprintjs/core';
import {
  ButtonGroup,
  Classes,
  Colors,
  Icon,
  PopoverNext,
} from '@blueprintjs/core';
import type { StyledComponent } from '@emotion/styled';
import styled from '@emotion/styled';
import type { MouseEvent } from 'react';
import { useLayoutEffect, useMemo, useRef } from 'react';

import type { ButtonProps } from '../button/index.js';
import { Button } from '../button/index.js';
import { normalizeIcon } from '../icon.js';

import type { BaseOverButtonProps, Placement } from './overflow_button.tsx';
import { OverflowButton } from './overflow_button.tsx';
import { ToolbarContext, useToolbarContext } from './toolbar_context.ts';
import { getTooltipLabel } from './tooltip_label.js';
import { useIsOverflow } from './use_is_overflow.tsx';

export type Overflow = 'wrap' | 'collapse';

export type PopoverInteractionType =
  'click' | 'hover' | 'click-target' | 'hover-target';

interface ToolbarBaseProps {
  intent?: Intent;
  disabled?: boolean;
}

export interface ToolbarProps
  extends
    ToolbarBaseProps,
    Pick<ButtonGroupProps, 'children' | 'vertical' | 'aria-label'> {
  /**
   * The type of interaction which triggers a popover to open.
   * This prop only affects children which are `Toolbar.PopoverItem`.
   *
   * {@link https://blueprintjs.com/docs/#core/components/popover.interactions}
   */
  popoverInteractionKind?: PopoverInteractionType;
  /**
   * Define what happens when there is not enough rom in the container
   * "wrap": Items wrap to the next line
   * "collapse": Collapse items into drop down menu
   * @default "wrap"
   */
  overflow?: Overflow;

  overflowButtonProps?: BaseOverButtonProps;
}

export interface ToolbarItemProps
  extends
    ToolbarBaseProps,
    Pick<
      ButtonProps,
      'id' | 'icon' | 'active' | 'tag' | 'tagProps' | 'aria-label'
    > {
  /**
   * Tooltip shown on hover.
   * If the tooltip is a string, or a `<TooltipHelpContent />` element, its
   * text (or title) will be used as a fallback for the aria-label.
   */
  tooltip?: TooltipProps['content'];
  tooltipProps?: Omit<TooltipProps, 'content'>;
  onClick?: (event: MouseEvent) => void;
}

interface ToolbarItemInternalProps extends ToolbarItemProps {
  isPopover: boolean;
}

export interface ToolbarPopoverItemProps extends Omit<
  PopoverNextProps,
  'targetProps'
> {
  itemProps: ToolbarItemProps;
}

const border = '1px solid rgb(247, 247, 247)';

interface ContainerProps {
  vertical: boolean;
  placement: Placement;
}

const Container = styled.div<ContainerProps>`
  display: flex;
  flex-direction: ${({ vertical, placement }) => {
    if (vertical) {
      return placement === 'start' ? 'column-reverse' : 'column';
    }
    return placement === 'start' ? 'row-reverse' : 'row';
  }};
  overflow: hidden;
  width: 100%;
`;

export const ToolbarButton: StyledComponent<ButtonProps> = styled(Button)`
  .${Classes.ICON} {
    /* Color of icon in button is lighter in Blueprintjs. We want a better contrast in the toolbars */
    color: ${Colors.DARK_GRAY3} !important;
    width: 16px;
    height: 16px;
    font-size: 12px;
  }

  .${Classes.TAG} {
    font-size: 10px;
    line-height: 12px;
    min-width: 12px;
    min-height: 12px;
  }
`;

export function Toolbar(props: ToolbarProps) {
  const {
    children,
    disabled,
    intent,
    vertical = false,
    popoverInteractionKind,
    overflow = 'wrap',
    overflowButtonProps,
    'aria-label': ariaLabel,
  } = props;

  const { placement = 'end' } = overflowButtonProps || {};

  const contextValue = useMemo(
    () => ({
      intent,
      vertical,
      disabled,
      popoverInteractionKind,
    }),
    [intent, vertical, disabled, popoverInteractionKind],
  );
  const ref = useRef<HTMLDivElement>(null);
  const isOverflowing = useIsOverflow({
    containerRef: ref,
    overflow,
    vertical,
  });

  // Work around wrong width on vertical flex when wrapping
  // In Chrome: recently fixed (https://bugs.chromium.org/p/chromium/issues/detail?id=507397)
  // In Firefox: work-around needed (https://bugzilla.mozilla.org/show_bug.cgi?id=995020)
  // In Safari: work-around needed
  useLayoutEffect(() => {
    if (!vertical || overflow !== 'wrap') {
      return;
    }

    function update() {
      const lastElement = ref.current?.lastElementChild;
      if (!ref.current || !lastElement) {
        return;
      }
      ref.current.style.width = 'initial';
      const divRect = ref.current.getBoundingClientRect();
      const lastElementRect = lastElement.getBoundingClientRect();
      const width = `${lastElementRect.right - divRect.left}px`;
      if (ref.current.style.width !== width) {
        ref.current.style.width = width;
      }
    }

    const element = ref.current;
    if (!element) {
      return;
    }

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.unobserve(element);
  }, [overflow, vertical]);

  if (overflow === 'wrap') {
    return (
      <ToolbarContext value={contextValue}>
        <ButtonGroup
          role="toolbar"
          aria-label={ariaLabel}
          ref={ref}
          key={String(vertical)}
          vertical={vertical}
          variant="minimal"
          style={{
            flexWrap: 'wrap',
            borderRight: vertical ? border : undefined,
          }}
        >
          {children}
        </ButtonGroup>
      </ToolbarContext>
    );
  }

  return (
    <ToolbarContext value={contextValue}>
      <Container vertical={vertical} placement={placement}>
        <ButtonGroup
          role="toolbar"
          aria-label={ariaLabel}
          ref={ref}
          // Reset because of layout effect above
          // TODO: remove once the workaround is no longer needed
          key={String(vertical)}
          vertical={vertical}
          variant="minimal"
          style={{
            flex: 1,
            flexWrap: 'nowrap',
            overflow: 'hidden',
            borderRight: vertical ? border : undefined,
          }}
        >
          {children}
        </ButtonGroup>
        {isOverflowing && (
          <OverflowButton
            placement={placement}
            vertical={vertical}
            intent={intent}
            disabled={disabled}
            {...overflowButtonProps}
          >
            {children}
          </OverflowButton>
        )}
      </Container>
    </ToolbarContext>
  );
}

function ToolbarItem(props: ToolbarItemProps) {
  return <ToolbarItemInternal {...props} isPopover={false} />;
}

function ToolbarItemInternal(props: ToolbarItemInternalProps) {
  const {
    active,
    icon,
    onClick,
    tooltip,
    tooltipProps,
    intent: itemIntent,
    disabled: itemDisabled,
    isPopover,
    'aria-label': ariaLabel,
    ...other
  } = props;

  const {
    intent: toolbarIntent,
    disabled: toolbarDisabled,
    vertical,
  } = useToolbarContext();
  const intent = itemIntent ?? toolbarIntent;
  const disabled = itemDisabled ?? toolbarDisabled;

  const normalizedIcon = normalizeIcon(icon, 16);

  return (
    <ToolbarButton
      disabled={disabled}
      intent={intent}
      type="button"
      active={active ?? false}
      // Do not set a pressed state when active is undefined.
      aria-pressed={active}
      onClick={onClick}
      aria-label={ariaLabel ?? getTooltipLabel(tooltip)}
      style={{
        position: 'relative',
        fontSize: '1.125em',
        width: 'fit-content',
      }}
      icon={
        isPopover ? (
          <div style={{ display: 'contents' }}>
            {/*For the icon to be properly styled, it should not have any siblings*/}
            <div style={{ display: 'contents' }}>{normalizedIcon}</div>
            <Icon
              aria-hidden
              icon="caret-right"
              size={9}
              style={{
                transform: 'rotate(45deg)',
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 9,
                height: 9,
              }}
            />
          </div>
        ) : (
          normalizedIcon
        )
      }
      tooltipProps={
        !tooltip
          ? undefined
          : {
              content: tooltip,
              placement: vertical ? 'right' : 'bottom',
              intent,
              compact: true,
              hoverCloseDelay: 300,
              hoverOpenDelay: 300,
              interactionKind: 'hover',
              ...tooltipProps,
            }
      }
      {...other}
    />
  );
}

Toolbar.Item = ToolbarItem;

const ToolbarPopover = styled(PopoverNext)`
  .${Classes.ICON} {
    color: ${Colors.DARK_GRAY3};
  }
`;

Toolbar.PopoverItem = function ToolbarPopoverItem(
  props: ToolbarPopoverItemProps,
) {
  const { itemProps, ...other } = props;
  const { disabled, vertical, popoverInteractionKind } = useToolbarContext();

  return (
    <ToolbarPopover
      shouldReturnFocusOnClose={false}
      animation="minimal"
      arrow={false}
      disabled={disabled}
      placement={vertical ? 'right-start' : 'bottom-start'}
      interactionKind={popoverInteractionKind}
      hasBackdrop={popoverInteractionKind === 'click'}
      hoverCloseDelay={0}
      renderTarget={({ isOpen, className, ...targetProps }) => (
        <span {...targetProps} style={{ flex: '0 0 auto' }}>
          <ToolbarItemInternal isPopover {...itemProps} />
        </span>
      )}
      {...other}
    />
  );
};
