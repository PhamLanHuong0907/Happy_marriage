import { useState, useEffect, useCallback, useRef } from "react";
import { Heart, Clock, Trophy, Users, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import weddingImage from "@/assets/wedding-puzzle.jpg";

interface PuzzlePiece {
  id: number;
  correctPosition: number;
  currentPosition: number | null;
  imageX: number;
  imageY: number;
  clipPath: string;
  offsetX: number;
  offsetY: number;
}

const GRID_COLS = 4;
const GRID_ROWS = 3;
const GAME_TIME = 30 * 60;
const TAB_SIZE = 0.2; // Tab size as percentage of piece size

// Generate jigsaw clip path for a piece
const generateJigsawPath = (
  row: number,
  col: number,
  totalRows: number,
  totalCols: number,
  pieceWidth: number,
  pieceHeight: number
): { path: string; offsetX: number; offsetY: number; fullWidth: number; fullHeight: number } => {
  const tabW = pieceWidth * TAB_SIZE;
  const tabH = pieceHeight * TAB_SIZE;
  
  // Determine which edges have tabs (outward) or slots (inward)
  // Use consistent pattern based on position
  const hasTop = row > 0;
  const hasBottom = row < totalRows - 1;
  const hasLeft = col > 0;
  const hasRight = col < totalCols - 1;
  
  // Tab direction: alternate pattern for interlocking
  const topOut = hasTop && (row + col) % 2 === 0;
  const bottomOut = hasBottom && (row + col + 1) % 2 === 0;
  const leftOut = hasLeft && (row + col) % 2 === 1;
  const rightOut = hasRight && (row + col + 1) % 2 === 1;

  // Calculate offsets for pieces with outward tabs
  const offsetX = leftOut ? tabW : 0;
  const offsetY = topOut ? tabH : 0;
  const fullWidth = pieceWidth + (leftOut ? tabW : 0) + (rightOut ? tabW : 0);
  const fullHeight = pieceHeight + (topOut ? tabH : 0) + (bottomOut ? tabH : 0);

  // Starting position accounting for offset
  const startX = leftOut ? tabW : 0;
  const startY = topOut ? tabH : 0;

  let path = `M ${startX} ${startY} `;

  // Top edge
  if (hasTop) {
    const midX = startX + pieceWidth / 2;
    if (topOut) {
      // Outward tab
      path += `L ${midX - tabW} ${startY} `;
      path += `C ${midX - tabW} ${startY - tabH * 0.5}, ${midX - tabW * 0.5} ${startY - tabH}, ${midX} ${startY - tabH} `;
      path += `C ${midX + tabW * 0.5} ${startY - tabH}, ${midX + tabW} ${startY - tabH * 0.5}, ${midX + tabW} ${startY} `;
      path += `L ${startX + pieceWidth} ${startY} `;
    } else {
      // Inward slot
      path += `L ${midX - tabW} ${startY} `;
      path += `C ${midX - tabW} ${startY + tabH * 0.5}, ${midX - tabW * 0.5} ${startY + tabH}, ${midX} ${startY + tabH} `;
      path += `C ${midX + tabW * 0.5} ${startY + tabH}, ${midX + tabW} ${startY + tabH * 0.5}, ${midX + tabW} ${startY} `;
      path += `L ${startX + pieceWidth} ${startY} `;
    }
  } else {
    path += `L ${startX + pieceWidth} ${startY} `;
  }

  // Right edge
  if (hasRight) {
    const midY = startY + pieceHeight / 2;
    const rightX = startX + pieceWidth;
    if (rightOut) {
      path += `L ${rightX} ${midY - tabH} `;
      path += `C ${rightX + tabW * 0.5} ${midY - tabH}, ${rightX + tabW} ${midY - tabH * 0.5}, ${rightX + tabW} ${midY} `;
      path += `C ${rightX + tabW} ${midY + tabH * 0.5}, ${rightX + tabW * 0.5} ${midY + tabH}, ${rightX} ${midY + tabH} `;
      path += `L ${rightX} ${startY + pieceHeight} `;
    } else {
      path += `L ${rightX} ${midY - tabH} `;
      path += `C ${rightX - tabW * 0.5} ${midY - tabH}, ${rightX - tabW} ${midY - tabH * 0.5}, ${rightX - tabW} ${midY} `;
      path += `C ${rightX - tabW} ${midY + tabH * 0.5}, ${rightX - tabW * 0.5} ${midY + tabH}, ${rightX} ${midY + tabH} `;
      path += `L ${rightX} ${startY + pieceHeight} `;
    }
  } else {
    path += `L ${startX + pieceWidth} ${startY + pieceHeight} `;
  }

  // Bottom edge
  if (hasBottom) {
    const midX = startX + pieceWidth / 2;
    const bottomY = startY + pieceHeight;
    if (bottomOut) {
      path += `L ${midX + tabW} ${bottomY} `;
      path += `C ${midX + tabW} ${bottomY + tabH * 0.5}, ${midX + tabW * 0.5} ${bottomY + tabH}, ${midX} ${bottomY + tabH} `;
      path += `C ${midX - tabW * 0.5} ${bottomY + tabH}, ${midX - tabW} ${bottomY + tabH * 0.5}, ${midX - tabW} ${bottomY} `;
      path += `L ${startX} ${bottomY} `;
    } else {
      path += `L ${midX + tabW} ${bottomY} `;
      path += `C ${midX + tabW} ${bottomY - tabH * 0.5}, ${midX + tabW * 0.5} ${bottomY - tabH}, ${midX} ${bottomY - tabH} `;
      path += `C ${midX - tabW * 0.5} ${bottomY - tabH}, ${midX - tabW} ${bottomY - tabH * 0.5}, ${midX - tabW} ${bottomY} `;
      path += `L ${startX} ${bottomY} `;
    }
  } else {
    path += `L ${startX} ${startY + pieceHeight} `;
  }

  // Left edge
  if (hasLeft) {
    const midY = startY + pieceHeight / 2;
    if (leftOut) {
      path += `L ${startX} ${midY + tabH} `;
      path += `C ${startX - tabW * 0.5} ${midY + tabH}, ${startX - tabW} ${midY + tabH * 0.5}, ${startX - tabW} ${midY} `;
      path += `C ${startX - tabW} ${midY - tabH * 0.5}, ${startX - tabW * 0.5} ${midY - tabH}, ${startX} ${midY - tabH} `;
      path += `L ${startX} ${startY} `;
    } else {
      path += `L ${startX} ${midY + tabH} `;
      path += `C ${startX + tabW * 0.5} ${midY + tabH}, ${startX + tabW} ${midY + tabH * 0.5}, ${startX + tabW} ${midY} `;
      path += `C ${startX + tabW} ${midY - tabH * 0.5}, ${startX + tabW * 0.5} ${midY - tabH}, ${startX} ${midY - tabH} `;
      path += `L ${startX} ${startY} `;
    }
  } else {
    path += `L ${startX} ${startY} `;
  }

  path += "Z";

  return { path, offsetX, offsetY, fullWidth, fullHeight };
};

export const PuzzleGame = () => {
  const [gameState, setGameState] = useState<"waiting" | "playing" | "submitted" | "success">("waiting");
  const [timeLeft, setTimeLeft] = useState(GAME_TIME);
  const [player1Pieces, setPlayer1Pieces] = useState<PuzzlePiece[]>([]);
  const [player2Pieces, setPlayer2Pieces] = useState<PuzzlePiece[]>([]);
  const [player1Board, setPlayer1Board] = useState<(number | null)[]>(Array(GRID_COLS * GRID_ROWS / 2).fill(null));
  const [player2Board, setPlayer2Board] = useState<(number | null)[]>(Array(GRID_COLS * GRID_ROWS / 2).fill(null));
  const [draggedPiece, setDraggedPiece] = useState<{ piece: PuzzlePiece; player: 1 | 2 } | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setImageLoaded(true);
    };
    img.src = weddingImage;
  }, []);

  const initializePuzzle = useCallback(() => {
    if (!imageRef.current) return;

    const pieceWidth = imageRef.current.width / GRID_COLS;
    const pieceHeight = imageRef.current.height / GRID_ROWS;
    const halfPieces = (GRID_COLS * GRID_ROWS) / 2;

    const leftPieces: PuzzlePiece[] = [];
    const rightPieces: PuzzlePiece[] = [];

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const { path, offsetX, offsetY } = generateJigsawPath(
          row, col, GRID_ROWS, GRID_COLS, pieceWidth, pieceHeight
        );

        const piece: PuzzlePiece = {
          id: row * GRID_COLS + col,
          correctPosition: col < GRID_COLS / 2 
            ? row * (GRID_COLS / 2) + col 
            : row * (GRID_COLS / 2) + (col - GRID_COLS / 2),
          currentPosition: null,
          imageX: col * pieceWidth - offsetX,
          imageY: row * pieceHeight - offsetY,
          clipPath: path,
          offsetX,
          offsetY,
        };

        if (col < GRID_COLS / 2) {
          leftPieces.push(piece);
        } else {
          rightPieces.push(piece);
        }
      }
    }

    const shuffledLeft = [...leftPieces].sort(() => Math.random() - 0.5);
    const shuffledRight = [...rightPieces].sort(() => Math.random() - 0.5);

    setPlayer1Pieces(shuffledLeft);
    setPlayer2Pieces(shuffledRight);
    setPlayer1Board(Array(halfPieces).fill(null));
    setPlayer2Board(Array(halfPieces).fill(null));
  }, []);

  useEffect(() => {
    if (gameState !== "playing") return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState]);

  const startGame = () => {
    initializePuzzle();
    setTimeLeft(GAME_TIME);
    setGameState("playing");
    toast("🎮 Trò chơi bắt đầu! Hãy ghép hình trong 30 phút!");
  };

  const handleDragStart = (piece: PuzzlePiece, player: 1 | 2) => {
    setDraggedPiece({ piece, player });
  };

  const handleDrop = (slotIndex: number, player: 1 | 2) => {
    if (!draggedPiece || draggedPiece.player !== player) return;

    const { piece } = draggedPiece;
    const pieces = player === 1 ? player1Pieces : player2Pieces;
    const board = player === 1 ? player1Board : player2Board;
    const setBoard = player === 1 ? setPlayer1Board : setPlayer2Board;
    const setPieces = player === 1 ? setPlayer1Pieces : setPlayer2Pieces;

    if (board[slotIndex] !== null) {
      setDraggedPiece(null);
      return;
    }

    const newBoard = [...board];
    newBoard[slotIndex] = piece.id;
    setBoard(newBoard);

    const newPieces = pieces.map((p) =>
      p.id === piece.id ? { ...p, currentPosition: slotIndex } : p
    );
    setPieces(newPieces);

    setDraggedPiece(null);
  };

  const removePieceFromBoard = (slotIndex: number, player: 1 | 2) => {
    const board = player === 1 ? player1Board : player2Board;
    const pieces = player === 1 ? player1Pieces : player2Pieces;
    const setBoard = player === 1 ? setPlayer1Board : setPlayer2Board;
    const setPieces = player === 1 ? setPlayer1Pieces : setPlayer2Pieces;

    const pieceId = board[slotIndex];
    if (pieceId === null) return;

    const newBoard = [...board];
    newBoard[slotIndex] = null;
    setBoard(newBoard);

    const newPieces = pieces.map((p) =>
      p.id === pieceId ? { ...p, currentPosition: null } : p
    );
    setPieces(newPieces);
  };

  const handleSubmit = () => {
    setGameState("submitted");
    
    setTimeout(() => {
      const player1Correct = player1Pieces.every(
        (p) => p.currentPosition === p.correctPosition
      );
      const player2Correct = player2Pieces.every(
        (p) => p.currentPosition === p.correctPosition
      );

      if (player1Correct && player2Correct) {
        setGameState("success");
        toast.success("🎉 Chúc mừng! Hai bạn đã ghép hình thành công!");
      } else {
        toast.error("💔 Chưa đúng! Hãy thử lại nhé!");
        setTimeout(() => {
          setGameState("waiting");
        }, 2000);
      }
    }, 2000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (gameState === "success") {
    return (
      <div className="fixed inset-0 z-50">
        <iframe
          src="/heart-animation.html"
          className="w-full h-full border-0"
          title="Celebration"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-soft py-8 px-4">
      <div className="text-center mb-8 animate-fade-in">
        <h1 className="romantic-title mb-4">💕 Ghép Hình Tình Yêu 💕</h1>
        <p className="romantic-subtitle">Trò chơi đám cưới - Ghép 2 nửa yêu thương</p>
      </div>

      {gameState === "waiting" && (
        <div className="max-w-2xl mx-auto text-center animate-fade-in">
          <div className="player-card mb-8">
            <div className="mb-6">
              <Heart className="w-20 h-20 mx-auto text-primary heart-float" />
            </div>
            <h2 className="font-serif text-2xl mb-4 text-foreground">Hướng dẫn chơi</h2>
            <div className="text-muted-foreground space-y-2 mb-6">
              <p>🧩 Ảnh trái tim sẽ được chia làm 2 phần cho 2 người chơi</p>
              <p>⏱️ Mỗi người có 30 phút để ghép các mảnh ghép jigsaw</p>
              <p>🎯 Kéo thả các mảnh ghép vào đúng vị trí</p>
              <p>💑 Khi cả 2 hoàn thành, trái tim tình yêu sẽ được ghép lại!</p>
            </div>
            
            {imageLoaded && (
              <div className="mb-6">
                <p className="text-sm text-muted-foreground mb-2">Ảnh trái tim cần ghép:</p>
                <img
                  src={weddingImage}
                  alt="Wedding Heart"
                  className="max-w-full h-auto rounded-lg shadow-soft mx-auto"
                  style={{ maxHeight: "200px" }}
                />
              </div>
            )}

            <Button onClick={startGame} className="btn-romantic" disabled={!imageLoaded}>
              <Play className="w-5 h-5 mr-2" />
              Bắt đầu chơi
            </Button>
          </div>
        </div>
      )}

      {gameState === "playing" && (
        <>
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-3 bg-card px-6 py-3 rounded-full shadow-soft">
              <Clock className="w-6 h-6 text-primary" />
              <span className="timer-display">{formatTime(timeLeft)}</span>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-7xl mx-auto">
            <PlayerBoard
              playerNumber={1}
              pieces={player1Pieces}
              board={player1Board}
              onDragStart={(piece) => handleDragStart(piece, 1)}
              onDrop={(slot) => handleDrop(slot, 1)}
              onRemove={(slot) => removePieceFromBoard(slot, 1)}
              draggedPiece={draggedPiece}
              imageRef={imageRef}
            />

            <PlayerBoard
              playerNumber={2}
              pieces={player2Pieces}
              board={player2Board}
              onDragStart={(piece) => handleDragStart(piece, 2)}
              onDrop={(slot) => handleDrop(slot, 2)}
              onRemove={(slot) => removePieceFromBoard(slot, 2)}
              draggedPiece={draggedPiece}
              imageRef={imageRef}
            />
          </div>

          <div className="text-center mt-8">
            <Button onClick={handleSubmit} className="btn-romantic">
              <Trophy className="w-5 h-5 mr-2" />
              Hoàn thành & Ghép lại
            </Button>
          </div>
        </>
      )}

      {gameState === "submitted" && (
        <div className="max-w-2xl mx-auto text-center animate-fade-in">
          <div className="player-card">
            <Heart className="w-24 h-24 mx-auto text-primary animate-heart-beat mb-4" />
            <h2 className="font-serif text-2xl mb-2 text-foreground">Đang ghép lại trái tim...</h2>
            <p className="text-muted-foreground">Hai mảnh ghép đang được kết nối 💕</p>
          </div>
        </div>
      )}
    </div>
  );
};

interface PlayerBoardProps {
  playerNumber: 1 | 2;
  pieces: PuzzlePiece[];
  board: (number | null)[];
  onDragStart: (piece: PuzzlePiece) => void;
  onDrop: (slotIndex: number) => void;
  onRemove: (slotIndex: number) => void;
  draggedPiece: { piece: PuzzlePiece; player: 1 | 2 } | null;
  imageRef: React.MutableRefObject<HTMLImageElement | null>;
}

const PlayerBoard = ({
  playerNumber,
  pieces,
  board,
  onDragStart,
  onDrop,
  onRemove,
  draggedPiece,
  imageRef,
}: PlayerBoardProps) => {
  const availablePieces = pieces.filter((p) => p.currentPosition === null);
  const pieceSize = 90;
  const slotSize = 110;

  const pieceWidth = imageRef.current ? imageRef.current.width / GRID_COLS : 100;
  const pieceHeight = imageRef.current ? imageRef.current.height / GRID_ROWS : 100;
  const scale = pieceSize / Math.max(pieceWidth, pieceHeight);

  return (
    <div className="player-card animate-fade-in" style={{ animationDelay: `${playerNumber * 100}ms` }}>
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-5 h-5 text-primary" />
        <h3 className="font-serif text-xl text-foreground">
          {playerNumber === 1 ? "👰 Cô dâu" : "🤵 Chú rể"}
        </h3>
      </div>

      <div className="mb-6">
        <p className="text-sm text-muted-foreground mb-2">Bảng ghép hình:</p>
        <div
          className="grid gap-1 bg-muted p-2 rounded-lg mx-auto"
          style={{
            gridTemplateColumns: `repeat(${GRID_COLS / 2}, ${slotSize}px)`,
            width: "fit-content",
          }}
        >
          {board.map((pieceId, index) => {
            const piece = pieceId !== null ? pieces.find((p) => p.id === pieceId) : null;
            const isActive = draggedPiece?.player === playerNumber && pieceId === null;

            return (
              <div
                key={index}
                className={`puzzle-slot ${isActive ? "puzzle-slot-active" : ""}`}
                style={{ width: slotSize, height: slotSize }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDrop(index)}
                onClick={() => piece && onRemove(index)}
              >
                {piece && imageRef.current && (
                  <JigsawPiece
                    piece={piece}
                    imageRef={imageRef}
                    size={slotSize - 10}
                    weddingImage={weddingImage}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-sm text-muted-foreground mb-2">Các mảnh ghép ({availablePieces.length} còn lại):</p>
        <div className="flex flex-wrap gap-3 justify-center min-h-[120px] bg-muted/50 p-3 rounded-lg">
          {availablePieces.map((piece) => (
            <div
              key={piece.id}
              className="cursor-grab active:cursor-grabbing hover:scale-105 transition-transform"
              draggable
              onDragStart={() => onDragStart(piece)}
            >
              <JigsawPiece
                piece={piece}
                imageRef={imageRef}
                size={pieceSize}
                weddingImage={weddingImage}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface JigsawPieceProps {
  piece: PuzzlePiece;
  imageRef: React.MutableRefObject<HTMLImageElement | null>;
  size: number;
  weddingImage: string;
}

const JigsawPiece = ({ piece, imageRef, size, weddingImage }: JigsawPieceProps) => {
  if (!imageRef.current) return null;

  const pieceWidth = imageRef.current.width / GRID_COLS;
  const pieceHeight = imageRef.current.height / GRID_ROWS;
  const tabW = pieceWidth * TAB_SIZE;
  const tabH = pieceHeight * TAB_SIZE;
  
  // Calculate full size including tabs
  const fullWidth = pieceWidth + tabW * 2;
  const fullHeight = pieceHeight + tabH * 2;
  const scale = size / Math.max(fullWidth, fullHeight);

  const clipId = `clip-${piece.id}`;

  return (
    <svg
      width={fullWidth * scale}
      height={fullHeight * scale}
      viewBox={`0 0 ${fullWidth} ${fullHeight}`}
      style={{ filter: "drop-shadow(2px 2px 4px rgba(0,0,0,0.3))" }}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={piece.clipPath} />
        </clipPath>
      </defs>
      <image
        href={weddingImage}
        x={-piece.imageX}
        y={-piece.imageY}
        width={imageRef.current.width}
        height={imageRef.current.height}
        clipPath={`url(#${clipId})`}
      />
      <path
        d={piece.clipPath}
        fill="none"
        stroke="hsl(var(--border))"
        strokeWidth="2"
      />
    </svg>
  );
};

export default PuzzleGame;
