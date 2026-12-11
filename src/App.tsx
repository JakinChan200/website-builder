import { Fragment, useState, type CSSProperties } from "react"

type NodeType = "text" | "button" | "section"
type BuilderNode = {
  id: string
  type: NodeType
  content?: string
  children?: BuilderNode[]
  styles?: CSSProperties
}
type DropTarget = { parentId: string; index: number } | null

function findNode(node: BuilderNode, id: string): BuilderNode | undefined {
  if (node.id === id) return node
  for (const child of node.children ?? []) {
    const found = findNode(child, id)
    if (found) return found
  }
}
function findParent(
  node: BuilderNode,
  id: string
): { parent: BuilderNode; index: number } | undefined {
  const index = node.children?.findIndex((child) => child.id === id) ?? -1
  if (index >= 0) return { parent: node, index }
  for (const child of node.children ?? []) {
    const found = findParent(child, id)
    if (found) return found
  }
}
function containsId(node: BuilderNode, id: string): boolean {
  return (
    node.id === id ||
    Boolean(node.children?.some((child) => containsId(child, id)))
  )
}
function removeNode(
  node: BuilderNode,
  id: string
): [BuilderNode, BuilderNode?] {
  if (!node.children) return [node]
  const index = node.children.findIndex((child) => child.id === id)
  if (index >= 0)
    return [
      { ...node, children: node.children.filter((child) => child.id !== id) },
      node.children[index],
    ]
  for (const child of node.children) {
    const [updated, removed] = removeNode(child, id)
    if (removed)
      return [
        {
          ...node,
          children: node.children.map((current) =>
            current.id === child.id ? updated : current
          ),
        },
        removed,
      ]
  }
  return [node]
}
function insertNode(
  node: BuilderNode,
  parentId: string,
  index: number,
  child: BuilderNode
): BuilderNode {
  if (node.id === parentId) {
    const children = [...(node.children ?? [])]
    children.splice(Math.max(0, Math.min(index, children.length)), 0, child)
    return { ...node, children }
  }
  return node.children
    ? {
        ...node,
        children: node.children.map((current) =>
          insertNode(current, parentId, index, child)
        ),
      }
    : node
}
function updateNode(
  node: BuilderNode,
  id: string,
  change: Partial<BuilderNode>
): BuilderNode {
  if (node.id === id) return { ...node, ...change }
  return node.children
    ? {
        ...node,
        children: node.children.map((child) => updateNode(child, id, change)),
      }
    : node
}
function splitSectionStyles(styles?: CSSProperties) {
  const frame = { ...styles }
  const content: CSSProperties = {}
  for (const property of containerProperties) {
    if (styles?.[property] !== undefined) {
      ;(content as Record<string, unknown>)[property] = styles[property]
      delete frame[property]
    }
  }
  return { frame, content }
}

export default function App() {
  const [page, setPage] = useState<BuilderNode>({
    id: crypto.randomUUID(),
    type: "section",
    children: [],
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget>(null)

  function createNode(type: NodeType): BuilderNode {
    return {
      id: crypto.randomUUID(),
      type,
      content:
        type === "text" ? "Edit me" : type === "button" ? "Button" : undefined,
      children: type === "section" ? [] : undefined,
    }
  }
  function insertComponent(parentId: string, index: number, type: NodeType) {
    setPage((current) => insertNode(current, parentId, index, createNode(type)))
  }
  function moveNode(
    nodeId: string,
    targetParentId: string,
    targetIndex: number
  ) {
    setPage((current) => {
      const moving = findNode(current, nodeId)
      const source = findParent(current, nodeId)
      const target = findNode(current, targetParentId)
      if (
        !moving ||
        !source ||
        !target ||
        target.type !== "section" ||
        containsId(moving, targetParentId)
      )
        return current
      const [withoutMoving, removed] = removeNode(current, nodeId)
      if (!removed) return current
      const index =
        source.parent.id === targetParentId && source.index < targetIndex
          ? targetIndex - 1
          : targetIndex
      return insertNode(withoutMoving, targetParentId, index, removed)
    })
    setSelectedId(nodeId)
  }
  function startPaletteDrag(
    event: React.DragEvent<HTMLDivElement>,
    type: NodeType
  ) {
    event.dataTransfer.setData("builder-component", type)
    event.dataTransfer.effectAllowed = "copy"
  }
  function startNodeDrag(event: React.DragEvent<HTMLElement>, id: string) {
    event.stopPropagation()
    event.dataTransfer.setData("builder-node", id)
    event.dataTransfer.effectAllowed = "move"
  }
  function updateSelected(change: Partial<BuilderNode>) {
    if (selectedId)
      setPage((current) => updateNode(current, selectedId, change))
  }
  function updateNodeById(id: string, change: Partial<BuilderNode>) {
    setPage((current) => updateNode(current, id, change))
  }
  function deleteSelected() {
    if (!selectedId || selectedId === page.id) return
    setPage((current) => removeNode(current, selectedId)[0])
    setSelectedId(null)
  }
  const selectedNode = selectedId ? findNode(page, selectedId) : undefined

  return (
    <main className="builder-shell">
      <aside className="builder-sidebar">
        <p className="eyebrow">Page builder</p>
        <h1>Components</h1>
        <p className="sidebar-copy">
          Drag a component between items to place it exactly where you want.
        </p>
        {(["text", "button", "section"] as NodeType[]).map((type) => (
          <div
            className="component-card"
            key={type}
            draggable
            onDragStart={(event) => startPaletteDrag(event, type)}
            onDragEnd={() => setDropTarget(null)}
          >
            <span className="drag-dots" aria-hidden="true">
              ⠿
            </span>
            {type}
          </div>
        ))}
      </aside>
      <section
        className="builder-canvas"
        aria-label="Page canvas"
        onDragEnd={() => setDropTarget(null)}
        onDrop={() => setDropTarget(null)}
        onClick={() => setSelectedId(null)}
      >
        <div className="canvas-heading">
          <div>
            <p className="eyebrow">Canvas</p>
            <h2>Build your page</h2>
          </div>
          <p>Select an item to highlight it. Use its grip to reorder it.</p>
        </div>
        <RenderNode
          node={page}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          dropTarget={dropTarget}
          setDropTarget={setDropTarget}
          insertComponent={insertComponent}
          moveNode={moveNode}
          startNodeDrag={startNodeDrag}
          updateNodeById={updateNodeById}
          isRoot
        />
      </section>
      <Inspector
        node={selectedNode}
        updateNode={updateSelected}
        onDelete={
          selectedId && selectedId !== page.id ? deleteSelected : undefined
        }
      />
    </main>
  )
}

type InspectorProps = {
  node?: BuilderNode
  updateNode: (change: Partial<BuilderNode>) => void
  onDelete?: () => void
}

const lengthProperties = new Set<keyof CSSProperties>([
  "width",
  "height",
  "minWidth",
  "minHeight",
  "maxWidth",
  "maxHeight",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "borderWidth",
  "borderRadius",
  "fontSize",
  "letterSpacing",
  "gap",
  "rowGap",
  "columnGap",
  "top",
  "right",
  "bottom",
  "left",
])
const containerProperties = new Set<keyof CSSProperties>([
  "display",
  "flexDirection",
  "flexWrap",
  "justifyContent",
  "alignItems",
  "gap",
  "rowGap",
  "columnGap",
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridAutoFlow",
])

function PropertyGroup({
  title,
  open = false,
  children,
}: {
  title: string
  open?: boolean
  children: React.ReactNode
}) {
  return (
    <details className="property-group" open={open}>
      <summary>
        {title}
        <span>⌄</span>
      </summary>
      <div className="property-group-content">{children}</div>
    </details>
  )
}

function Inspector({ node, updateNode, onDelete }: InspectorProps) {
  if (!node)
    return (
      <aside className="properties-panel empty-properties">
        <p className="eyebrow">Properties</p>
        <p>Select an item on the canvas to edit its styles.</p>
      </aside>
    )
  const styles = node.styles ?? {}
  const setStyle = (property: keyof CSSProperties, value: string) => {
    const next = { ...styles, [property]: value || undefined }
    if (property === "borderWidth" && value && !styles.borderStyle)
      next.borderStyle = "solid"
    updateNode({ styles: next })
  }
  const field = (
    label: string,
    property: keyof CSSProperties,
    placeholder = "auto"
  ) => {
    const value = String(styles[property] ?? "")
    if (!lengthProperties.has(property))
      return (
        <label className="property-field" key={property}>
          <span>{label}</span>
          <input
            value={value}
            placeholder={placeholder}
            onChange={(event) => setStyle(property, event.target.value)}
          />
        </label>
      )
    const match = value.match(/^(-?\d*\.?\d+)(px|em|rem|%|vw|vh)?$/)
    const number = match?.[1] ?? value
    const unit = match?.[2] ?? "px"
    return (
      <label className="property-field" key={property}>
        <span>{label}</span>
        <div className="unit-field">
          <input
            value={number}
            placeholder={placeholder}
            onChange={(event) =>
              setStyle(
                property,
                event.target.value ? `${event.target.value}${unit}` : ""
              )
            }
          />
          <select
            value={unit}
            onChange={(event) =>
              setStyle(property, number ? `${number}${event.target.value}` : "")
            }
          >
            <option value="px">px</option>
            <option value="em">em</option>
            <option value="rem">rem</option>
            <option value="%">%</option>
            <option value="vw">vw</option>
            <option value="vh">vh</option>
          </select>
        </div>
      </label>
    )
  }
  const color = (
    label: string,
    property: keyof CSSProperties,
    fallback = "#ffffff"
  ) => (
    <label className="property-field color-field" key={property}>
      <span>{label}</span>
      <input
        type="color"
        value={String(styles[property] ?? fallback)}
        onChange={(event) => setStyle(property, event.target.value)}
      />
      <input
        value={String(styles[property] ?? "")}
        placeholder={fallback}
        onChange={(event) => setStyle(property, event.target.value)}
      />
    </label>
  )
  const select = (
    label: string,
    property: keyof CSSProperties,
    options: [string, string][]
  ) => (
    <label className="property-field">
      <span>{label}</span>
      <select
        value={String(styles[property] ?? "")}
        onChange={(event) => setStyle(property, event.target.value)}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <aside
      className="properties-panel"
      aria-label="Selected component properties"
    >
      <div className="properties-title">
        <div>
          <p className="eyebrow">Properties</p>
          <h2>{node.type}</h2>
        </div>
        <span className="selection-dot" />
      </div>
      {node.type !== "section" && (
        <PropertyGroup title="Content" open>
          <label className="property-field">
            <span>Text</span>
            <input
              value={node.content ?? ""}
              onChange={(event) => updateNode({ content: event.target.value })}
            />
          </label>
        </PropertyGroup>
      )}
      <PropertyGroup title="Layout" open>
        {select("Display", "display", [
          ["", "Default"],
          ["block", "Block"],
          ["inline-block", "Inline block"],
          ["flex", "Flex"],
          ["inline-flex", "Inline flex"],
          ["grid", "Grid"],
          ["none", "None"],
        ])}
        <div className="property-grid">
          {field("Width", "width")}
          {field("Height", "height")}
          {field("Min W", "minWidth")}
          {field("Min H", "minHeight")}
          {field("Max W", "maxWidth")}
          {field("Max H", "maxHeight")}
        </div>
        {select("Position", "position", [
          ["", "Static"],
          ["relative", "Relative"],
          ["absolute", "Absolute"],
          ["fixed", "Fixed"],
          ["sticky", "Sticky"],
        ])}
        {styles.position && styles.position !== "static" && (
          <div className="property-grid">
            {field("Top", "top", "auto")}
            {field("Right", "right", "auto")}
            {field("Bottom", "bottom", "auto")}
            {field("Left", "left", "auto")}
          </div>
        )}
        {select("Overflow", "overflow", [
          ["", "Visible"],
          ["hidden", "Hidden"],
          ["auto", "Auto"],
          ["scroll", "Scroll"],
        ])}
        {field("Z-index", "zIndex", "auto")}
      </PropertyGroup>
      {(styles.display === "flex" || styles.display === "inline-flex") && (
        <PropertyGroup title="Flexbox" open>
          {select("Direction", "flexDirection", [
            ["row", "Row"],
            ["row-reverse", "Row reverse"],
            ["column", "Column"],
            ["column-reverse", "Column reverse"],
          ])}
          {select("Wrap", "flexWrap", [
            ["", "No wrap"],
            ["wrap", "Wrap"],
            ["wrap-reverse", "Wrap reverse"],
          ])}
          {select("Justify", "justifyContent", [
            ["", "Start"],
            ["center", "Center"],
            ["flex-end", "End"],
            ["space-between", "Space between"],
            ["space-around", "Space around"],
            ["space-evenly", "Space evenly"],
          ])}
          {select("Align", "alignItems", [
            ["", "Stretch"],
            ["flex-start", "Start"],
            ["center", "Center"],
            ["flex-end", "End"],
            ["baseline", "Baseline"],
          ])}
          <div className="property-grid">
            {field("Gap", "gap", "0")}
            {field("Flex", "flex", "0 1 auto")}
          </div>
        </PropertyGroup>
      )}
      {styles.display === "grid" && (
        <PropertyGroup title="Grid" open>
          {field("Columns", "gridTemplateColumns", "repeat(2, 1fr)")}
          {field("Rows", "gridTemplateRows", "auto")}
          {field("Gap", "gap", "0")}
          {select("Flow", "gridAutoFlow", [
            ["row", "Row"],
            ["column", "Column"],
            ["dense", "Dense"],
          ])}
        </PropertyGroup>
      )}
      <PropertyGroup title="Spacing">
        <div className="property-grid">
          {field("Margin", "margin", "0")}
          {field("Padding", "padding", "0")}
          {field("Margin top", "marginTop", "0")}
          {field("Margin right", "marginRight", "0")}
          {field("Margin bottom", "marginBottom", "0")}
          {field("Margin left", "marginLeft", "0")}
          {field("Pad top", "paddingTop", "0")}
          {field("Pad right", "paddingRight", "0")}
          {field("Pad bottom", "paddingBottom", "0")}
          {field("Pad left", "paddingLeft", "0")}
        </div>
      </PropertyGroup>
      <PropertyGroup title="Fill & border">
        {color("Background", "backgroundColor")}
        {color("Text color", "color", "#111111")}
        <div className="property-grid">
          {field("Radius", "borderRadius", "0")}
          {field("Border width", "borderWidth", "0")}
        </div>
        {select("Border style", "borderStyle", [
          ["", "None"],
          ["solid", "Solid"],
          ["dashed", "Dashed"],
          ["dotted", "Dotted"],
          ["double", "Double"],
        ])}
        {color("Border color", "borderColor", "#000000")}
        {field("Shadow", "boxShadow", "none")}
        {field("Opacity", "opacity", "1")}
      </PropertyGroup>
      {node.type !== "section" && (
        <PropertyGroup title="Typography">
          {select("Font", "fontFamily", [
            ["", "Default"],
            ["Arial, sans-serif", "Arial"],
            ["Georgia, serif", "Georgia"],
            ["monospace", "Monospace"],
          ])}
          <div className="property-grid">
            {field("Size", "fontSize", "16")}
            {field("Weight", "fontWeight", "400")}
            {field("Line height", "lineHeight", "normal")}
            {field("Letter space", "letterSpacing", "0")}
          </div>
          {select("Align", "textAlign", [
            ["", "Default"],
            ["left", "Left"],
            ["center", "Center"],
            ["right", "Right"],
            ["justify", "Justify"],
          ])}
          {select("Transform", "textTransform", [
            ["", "None"],
            ["uppercase", "Uppercase"],
            ["lowercase", "Lowercase"],
            ["capitalize", "Capitalize"],
          ])}
          {select("Decoration", "textDecoration", [
            ["", "None"],
            ["underline", "Underline"],
            ["line-through", "Strike through"],
          ])}
        </PropertyGroup>
      )}
      {node.type === "button" && (
        <PropertyGroup title="Interaction">
          {select("Cursor", "cursor", [
            ["", "Default"],
            ["pointer", "Pointer"],
            ["not-allowed", "Not allowed"],
            ["grab", "Grab"],
          ])}
        </PropertyGroup>
      )}
      {onDelete && (
        <button type="button" className="delete-node" onClick={onDelete}>
          Delete {node.type}
        </button>
      )}
    </aside>
  )
}

type RenderProps = {
  node: BuilderNode
  selectedId: string | null
  setSelectedId: (id: string | null) => void
  dropTarget: DropTarget
  setDropTarget: (target: DropTarget) => void
  insertComponent: (parentId: string, index: number, type: NodeType) => void
  moveNode: (nodeId: string, parentId: string, index: number) => void
  startNodeDrag: (event: React.DragEvent<HTMLElement>, id: string) => void
  updateNodeById: (id: string, change: Partial<BuilderNode>) => void
  isRoot?: boolean
}

function DropZone({
  parentId,
  index,
  vertical,
  dropTarget,
  setDropTarget,
  insertComponent,
  moveNode,
}: Pick<
  RenderProps,
  "dropTarget" | "setDropTarget" | "insertComponent" | "moveNode"
> & { parentId: string; index: number; vertical?: boolean }) {
  const isTarget =
    dropTarget?.parentId === parentId && dropTarget.index === index
  return (
    <div
      className={`drop-zone ${vertical ? "is-vertical" : ""} ${isTarget ? "is-target" : ""}`}
      onDragEnter={(event) => {
        if (
          event.dataTransfer.types.includes("builder-component") ||
          event.dataTransfer.types.includes("builder-node")
        )
          setDropTarget({ parentId, index })
      }}
      onDragLeave={() => setDropTarget(null)}
      onDragOver={(event) => {
        if (
          event.dataTransfer.types.includes("builder-component") ||
          event.dataTransfer.types.includes("builder-node")
        )
          event.preventDefault()
      }}
      onDrop={(event) => {
        const type = event.dataTransfer.getData("builder-component") as NodeType
        const nodeId = event.dataTransfer.getData("builder-node")
        if (!type && !nodeId) return
        event.preventDefault()
        event.stopPropagation()
        if (type) insertComponent(parentId, index, type)
        else moveNode(nodeId, parentId, index)
        setDropTarget(null)
      }}
    />
  )
}

function Grip({
  id,
  startNodeDrag,
  setDropTarget,
}: Pick<RenderProps, "startNodeDrag" | "setDropTarget"> & { id: string }) {
  return (
    <span
      className="item-grip"
      draggable
      role="button"
      tabIndex={0}
      aria-label="Drag to reposition"
      title="Drag to reposition"
      onClick={(event) => event.stopPropagation()}
      onDragStart={(event) => startNodeDrag(event, id)}
      onDragEnd={() => setDropTarget(null)}
    >
      ⠿
    </span>
  )
}

function RenderNode(props: RenderProps) {
  const {
    node,
    selectedId,
    setSelectedId,
    dropTarget,
    setDropTarget,
    insertComponent,
    moveNode,
    startNodeDrag,
    updateNodeById,
    isRoot,
  } = props
  if (node.type === "section") {
    const children = node.children ?? []
    const { frame, content } = splitSectionStyles(node.styles)
    const isRowLayout =
      (content.display === "flex" || content.display === "inline-flex") &&
      (content.flexDirection === undefined ||
        content.flexDirection === "row" ||
        content.flexDirection === "row-reverse")
    return (
      <div
        className={`builder-section ${selectedId === node.id ? "is-selected" : ""} ${isRoot ? "root-section" : ""}`}
        style={frame}
        onClick={(event) => {
          event.stopPropagation()
          setSelectedId(node.id)
        }}
        onDragOver={(event) => {
          if (
            event.dataTransfer.types.includes("builder-component") ||
            event.dataTransfer.types.includes("builder-node")
          )
            event.preventDefault()
        }}
        onDrop={(event) => {
          const type = event.dataTransfer.getData(
            "builder-component"
          ) as NodeType
          const id = event.dataTransfer.getData("builder-node")
          if (!type && !id) return
          event.preventDefault()
          event.stopPropagation()
          if (type) insertComponent(node.id, children.length, type)
          else if (id !== node.id) moveNode(id, node.id, children.length)
        }}
      >
        {!isRoot && (
          <Grip
            id={node.id}
            startNodeDrag={startNodeDrag}
            setDropTarget={setDropTarget}
          />
        )}
        <div className="section-content" style={content}>
          {children.map((child, index) => (
            <Fragment key={child.id}>
              <DropZone
                parentId={node.id}
                index={index}
                vertical={isRowLayout}
                dropTarget={dropTarget}
                setDropTarget={setDropTarget}
                insertComponent={insertComponent}
                moveNode={moveNode}
              />
              <RenderNode {...props} node={child} isRoot={false} />
            </Fragment>
          ))}
          <DropZone
            parentId={node.id}
            index={children.length}
            vertical={isRowLayout}
            dropTarget={dropTarget}
            setDropTarget={setDropTarget}
            insertComponent={insertComponent}
            moveNode={moveNode}
          />
        </div>
      </div>
    )
  }
  const className = node.type === "text" ? "editable-text" : "canvas-button"
  const content =
    node.type === "text" ? (
      <div
        key={node.content}
        className={className}
        style={node.styles}
        contentEditable
        suppressContentEditableWarning
        onBlur={(event) => {
          const text = event.currentTarget.innerText
          if (text !== node.content) updateNodeById(node.id, { content: text })
        }}
      >
        {node.content}
      </div>
    ) : (
      <button className={className} style={node.styles}>
        {node.content}
      </button>
    )
  return (
    <div
      className={`canvas-item ${selectedId === node.id ? "is-selected" : ""}`}
      onClick={(event) => {
        event.stopPropagation()
        setSelectedId(node.id)
      }}
    >
      <Grip
        id={node.id}
        startNodeDrag={startNodeDrag}
        setDropTarget={setDropTarget}
      />
      {content}
    </div>
  )
}
