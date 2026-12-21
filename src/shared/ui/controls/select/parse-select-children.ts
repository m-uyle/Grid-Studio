/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

export interface SelectOption {
  disabled?: boolean;
  index: number;
  label: string;
  value: string;
}

export type ParsedSection =
  | { type: "group"; label: string; options: SelectOption[] }
  | { type: "option"; option: SelectOption };

const isEmptyNode = (node: ReactNode): boolean =>
  node === null || node === undefined || typeof node === "boolean";

const isIterableNode = (node: ReactNode): node is Iterable<ReactNode> =>
  typeof node === "object" &&
  node !== null &&
  !isValidElement(node) &&
  Symbol.iterator in node;

const toPropString = (value: unknown, fallback = ""): string =>
  value === undefined || value === null ? fallback : String(value);

const extractNodeText = (node: ReactNode): string => {
  if (isEmptyNode(node)) {
    return "";
  }
  if (
    typeof node === "string" ||
    typeof node === "number" ||
    typeof node === "bigint"
  ) {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodeText).join("");
  }
  if (isIterableNode(node)) {
    return Array.from(node, extractNodeText).join("");
  }
  if (isValidElement(node)) {
    const { props } = node as ReactElement<{ children?: ReactNode }>;
    return extractNodeText(props.children);
  }
  return "";
};

const extractOptionProps = (
  optEl: ReactElement<Record<string, unknown>>,
  index: number,
  groupDisabled = false
): SelectOption => {
  const { props } = optEl;
  const childText = extractNodeText(props.children as ReactNode);
  const val = toPropString(props.value, childText);
  const explicitLabel = toPropString(props.label);
  const label = childText || explicitLabel || val;

  return {
    index,
    value: val,
    label,
    disabled: groupDisabled || Boolean(props.disabled),
  };
};

interface TraversalContext {
  flatOptions: SelectOption[];
  sections: ParsedSection[];
}

const traverseNodes = (
  nodes: ReactNode,
  ctx: TraversalContext,
  targetGroup?: SelectOption[],
  groupDisabled = false
): void => {
  if (isEmptyNode(nodes)) {
    return;
  }

  if (Array.isArray(nodes) || isIterableNode(nodes)) {
    for (const child of nodes) {
      traverseNodes(child, ctx, targetGroup, groupDisabled);
    }
    return;
  }

  if (!isValidElement(nodes)) {
    return;
  }

  const element = nodes as ReactElement<Record<string, unknown>>;
  const { type, props } = element;

  if (type === Fragment) {
    traverseNodes(props.children as ReactNode, ctx, targetGroup, groupDisabled);
    return;
  }

  if (type === "optgroup" && !targetGroup) {
    const groupOptions: SelectOption[] = [];
    traverseNodes(
      props.children as ReactNode,
      ctx,
      groupOptions,
      Boolean(props.disabled)
    );

    if (groupOptions.length > 0) {
      ctx.sections.push({
        type: "group",
        label: toPropString(props.label),
        options: groupOptions,
      });
    }
    return;
  }

  if (type === "option") {
    const opt = extractOptionProps(
      element,
      ctx.flatOptions.length,
      groupDisabled
    );
    ctx.flatOptions.push(opt);
    if (targetGroup) {
      targetGroup.push(opt);
    } else {
      ctx.sections.push({ type: "option", option: opt });
    }
    return;
  }

  if (!isEmptyNode(props.children as ReactNode)) {
    traverseNodes(props.children as ReactNode, ctx, targetGroup, groupDisabled);
  }
};

/**
 * Parses declarative `<option>` and `<optgroup>` JSX children into flat options
 * and grouped sections for rendering and keyboard navigation.
 */
export const parseSelectChildren = (
  children: ReactNode
): {
  flatOptions: SelectOption[];
  sections: ParsedSection[];
} => {
  const ctx: TraversalContext = {
    flatOptions: [],
    sections: [],
  };
  traverseNodes(children, ctx);
  return ctx;
};
